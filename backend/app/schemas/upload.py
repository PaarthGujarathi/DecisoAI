from pydantic import BaseModel
from typing import Any
from app.schemas.datasets import DatasetProfileDetail


class UploadResponse(DatasetProfileDetail):
    pass


class ActiveDatasetResponse(BaseModel):
    active: bool
    dataset: DatasetProfileDetail | None = None