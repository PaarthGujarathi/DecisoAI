"""FastAPI router for Custom Forecast Builder, ML engine runs, history, AI insights, and exports."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response

from app.schemas.forecast import (
    FilterValuesRequest,
    FilterValuesResponse,
    ForecastConfigResponse,
    ForecastHistoryItem,
    ForecastResultResponse,
    ForecastRunRequest,
)
from app.services.forecast_data_service import (
    InsufficientDataError,
    get_filter_options,
    get_forecast_config,
)
from app.services.forecast_service import (
    ForecastNotFoundError,
    export_forecast_csv,
    export_forecast_pdf,
    refresh_forecast_insights_sync,
    run_forecast_sync,
)
from app.services.forecast_store import forecast_store

router = APIRouter(prefix="/forecast", tags=["Forecast"])


@router.get("/config", response_model=ForecastConfigResponse)
def get_config(dataset_id: str | None = Query(default=None)):
    try:
        return get_forecast_config(dataset_id=dataset_id)
    except InsufficientDataError as exc:
        raise HTTPException(
            status_code=400,
            detail={"message": exc.message, "details": exc.details},
        ) from exc


@router.post("/filter-values", response_model=FilterValuesResponse)
def post_filter_values(payload: FilterValuesRequest):
    try:
        return get_filter_options(
            dimension=payload.dimension,
            filters=payload.filters,
            dataset_id=payload.dataset_id,
        )
    except InsufficientDataError as exc:
        raise HTTPException(
            status_code=400,
            detail={"message": exc.message, "details": exc.details},
        ) from exc


@router.post("/run", response_model=ForecastResultResponse)
async def post_run_forecast(payload: ForecastRunRequest):
    try:
        return await run_in_threadpool(run_forecast_sync, payload)
    except InsufficientDataError as exc:
        raise HTTPException(
            status_code=422,
            detail={"message": exc.message, "details": exc.details},
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail={"message": f"Forecast generation failed: {exc}"},
        ) from exc


@router.get("/history", response_model=list[ForecastHistoryItem])
def get_forecast_history(dataset_id: str | None = Query(default=None)):
    return forecast_store.list_history(dataset_id=dataset_id)


@router.get("/{forecast_id}", response_model=ForecastResultResponse)
def get_forecast_by_id(forecast_id: str):
    res = forecast_store.get_by_id(forecast_id)
    if res is None:
        raise HTTPException(status_code=404, detail={"message": f"Forecast '{forecast_id}' not found."})
    return res


@router.delete("/{forecast_id}")
def delete_forecast_by_id(forecast_id: str):
    deleted = forecast_store.delete_by_id(forecast_id)
    if not deleted:
        raise HTTPException(status_code=404, detail={"message": f"Forecast '{forecast_id}' not found."})
    return {"deleted": True, "forecast_id": forecast_id}


@router.post("/{forecast_id}/insights", response_model=ForecastResultResponse)
async def post_refresh_insights(forecast_id: str):
    try:
        return await run_in_threadpool(refresh_forecast_insights_sync, forecast_id)
    except ForecastNotFoundError as exc:
        raise HTTPException(status_code=404, detail={"message": str(exc)}) from exc


@router.get("/{forecast_id}/export")
def get_export_forecast(
    forecast_id: str,
    format: str = Query(default="csv", pattern="^(csv|pdf)$"),
):
    try:
        if format == "pdf":
            filename, pdf_bytes = export_forecast_pdf(forecast_id)
            return Response(
                content=pdf_bytes,
                media_type="application/pdf",
                headers={"Content-Disposition": f'attachment; filename="{filename}"'},
            )
        filename, csv_text = export_forecast_csv(forecast_id)
        return Response(
            content=csv_text.encode("utf-8"),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    except ForecastNotFoundError as exc:
        raise HTTPException(status_code=404, detail={"message": str(exc)}) from exc
