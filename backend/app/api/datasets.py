import logging
from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse

from app.schemas.datasets import (
    CleaningApplyRequest,
    CleaningApplyResponse,
    CleaningPreviewRequest,
    CleaningPreviewResponse,
    DataQualityReport,
    DatasetLibraryResponse,
    DatasetProfileDetail,
    PaginatedPreviewResponse,
    RenameDatasetRequest,
    UpdateMappingsRequest,
)
from app.services.dataset_service import DatasetNotFoundError, dataset_service
from app.services.upload_service import upload_service

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/datasets",
    tags=["Datasets"],
)


def _handle_dataset_error(exc: Exception) -> HTTPException:
    if isinstance(exc, DatasetNotFoundError):
        return HTTPException(status_code=404, detail=str(exc))
    if isinstance(exc, ValueError):
        return HTTPException(status_code=400, detail=str(exc))
    logger.exception("Unexpected dataset service error: %s", exc)
    return HTTPException(status_code=500, detail=f"Dataset operation failed: {str(exc)}")


@router.get("", response_model=DatasetLibraryResponse)
async def list_datasets():
    return dataset_service.list_datasets()


@router.post("/upload", response_model=DatasetProfileDetail)
async def upload_new_dataset(file: UploadFile = File(...)):
    return upload_service.process_csv(file)


@router.get("/{dataset_id}", response_model=DatasetProfileDetail)
async def get_dataset_details(dataset_id: str):
    try:
        return dataset_service.get_dataset_detail(dataset_id)
    except Exception as exc:
        raise _handle_dataset_error(exc)


@router.post("/{dataset_id}/activate", response_model=DatasetProfileDetail)
async def activate_dataset(dataset_id: str):
    try:
        return dataset_service.activate_dataset(dataset_id)
    except Exception as exc:
        raise _handle_dataset_error(exc)


@router.patch("/{dataset_id}", response_model=DatasetProfileDetail)
async def rename_dataset(dataset_id: str, request: RenameDatasetRequest):
    try:
        return dataset_service.rename_dataset(dataset_id, request.name)
    except Exception as exc:
        raise _handle_dataset_error(exc)


@router.delete("/{dataset_id}")
async def delete_dataset(dataset_id: str):
    try:
        return dataset_service.delete_dataset(dataset_id)
    except Exception as exc:
        raise _handle_dataset_error(exc)


@router.get("/{dataset_id}/preview", response_model=PaginatedPreviewResponse)
async def preview_dataset(
    dataset_id: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    search: str | None = Query(None),
    column: str | None = Query(None),
):
    try:
        return dataset_service.get_paginated_preview(
            dataset_id=dataset_id,
            page=page,
            page_size=page_size,
            search=search,
            column=column,
        )
    except Exception as exc:
        raise _handle_dataset_error(exc)


@router.get("/{dataset_id}/quality", response_model=DataQualityReport)
async def get_quality_report(dataset_id: str):
    try:
        return dataset_service.get_quality_report(dataset_id)
    except Exception as exc:
        raise _handle_dataset_error(exc)


@router.put("/{dataset_id}/mappings", response_model=DatasetProfileDetail)
async def update_column_mappings(dataset_id: str, request: UpdateMappingsRequest):
    try:
        return dataset_service.update_mappings(dataset_id, request.mappings)
    except Exception as exc:
        raise _handle_dataset_error(exc)


@router.post("/{dataset_id}/cleaning/preview", response_model=CleaningPreviewResponse)
async def preview_cleaning(dataset_id: str, request: CleaningPreviewRequest):
    try:
        actions = [a.model_dump() for a in request.actions]
        return dataset_service.preview_cleaning(dataset_id, actions)
    except Exception as exc:
        raise _handle_dataset_error(exc)


@router.post("/{dataset_id}/cleaning/apply", response_model=CleaningApplyResponse)
async def apply_cleaning(dataset_id: str, request: CleaningApplyRequest):
    try:
        actions = [a.model_dump() for a in request.actions]
        return dataset_service.apply_cleaning(
            dataset_id=dataset_id,
            actions=actions,
            new_name=request.new_name,
            set_active=request.set_active,
        )
    except Exception as exc:
        raise _handle_dataset_error(exc)


@router.get("/{dataset_id}/download")
async def download_dataset(dataset_id: str):
    try:
        file_path, download_name = dataset_service.get_dataset_csv_path(dataset_id)
        return FileResponse(
            path=str(file_path),
            media_type="text/csv",
            filename=download_name,
        )
    except Exception as exc:
        raise _handle_dataset_error(exc)
