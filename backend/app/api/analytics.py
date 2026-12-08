from fastapi import APIRouter, HTTPException, UploadFile, File
import pandas as pd

from app.services.analytics_service import analytics_service
from app.services.dataset_service import dataset_service
from app.schemas.analytics import AnalyticsResponse, DashboardAnalyticsResponse


router = APIRouter(
    prefix="/analytics",
    tags=["Analytics"],
)


@router.get(
    "/dashboard",
    response_model=DashboardAnalyticsResponse,
)
async def get_dashboard_analytics():
    active = dataset_service.get_active_dataset()
    if active is None:
        return {"has_dataset": False}

    df, meta = active
    try:
        mapping_dict = {
            entry["column"]: entry["selected_role"]
            for entry in (meta.get("column_mappings") or [])
            if entry.get("column") and entry.get("selected_role")
        }
        return analytics_service.build_dashboard_analytics(
            df=df,
            filename=meta.get("filename"),
            dataset_id=meta.get("dataset_id"),
            completeness=meta.get("quality", {}).get("completeness"),
            column_mappings=mapping_dict,
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Dashboard analytics calculation failed: {str(e)}",
        )


@router.post(
    "/analyze",
    response_model=AnalyticsResponse,
)
async def analyze_dataset(
    file: UploadFile = File(...)
):
    if not file.filename.endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Only CSV files are supported."
        )

    try:
        df = pd.read_csv(file.file)
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Unable to read CSV file."
        )

    required_columns = {
        "Product",
        "Cost",
        "Price",
        "Quantity",
        "Region",
    }

    missing_columns = required_columns - set(df.columns)

    if missing_columns:
        raise HTTPException(
            status_code=400,
            detail=f"Missing required columns: {sorted(missing_columns)}"
        )

    try:
        result = analytics_service.calculate_metrics(df)
        return result

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Analytics calculation failed: {str(e)}"
        )