from fastapi import APIRouter, UploadFile, File

from app.schemas.upload import UploadResponse, ActiveDatasetResponse
from app.services.upload_service import upload_service
from app.services.dataset_service import dataset_service

router = APIRouter(
    prefix="/upload",
    tags=["Upload"],
)


@router.post("/dataset", response_model=UploadResponse)
async def upload_dataset(file: UploadFile = File(...)):
    return upload_service.process_csv(file)


@router.get("/active", response_model=ActiveDatasetResponse)
async def get_active_dataset():
    profile = dataset_service.get_active_profile()
    if profile is None:
        return {"active": False, "dataset": None}
    return {"active": True, "dataset": profile}


@router.delete("/active")
async def clear_active_dataset():
    dataset_service.clear_active_dataset()
    return {"cleared": True}