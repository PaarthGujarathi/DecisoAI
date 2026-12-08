import csv
import io
from pathlib import Path
import pandas as pd
from fastapi import UploadFile, HTTPException
from app.services.dataset_service import dataset_service


class UploadService:

    def _detect_duplicate_headers(self, raw_bytes: bytes) -> list[str]:
        try:
            text_stream = io.StringIO(raw_bytes.decode("utf-8-sig", errors="replace"))
            reader = csv.reader(text_stream)
            headers = next(reader, [])
            seen: set[str] = set()
            duplicates: list[str] = []
            for h in headers:
                cleaned = h.strip()
                if cleaned in seen and cleaned not in duplicates:
                    duplicates.append(cleaned)
                seen.add(cleaned)
            return duplicates
        except Exception:
            return []

    def process_csv(self, file: UploadFile) -> dict:
        raw_name = Path(file.filename or "dataset.csv").name
        filename = raw_name.strip() or "dataset.csv"
        if not filename.lower().endswith(".csv"):
            raise HTTPException(
                status_code=400,
                detail="Only CSV files (.csv) are supported.",
            )

        try:
            raw_bytes = file.file.read()
        except Exception:
            raise HTTPException(
                status_code=400,
                detail="Unable to read uploaded file.",
            )

        file_size = len(raw_bytes)
        if file_size == 0:
            raise HTTPException(
                status_code=400,
                detail="Uploaded dataset is empty.",
            )

        duplicate_headers = self._detect_duplicate_headers(raw_bytes)

        try:
            df = pd.read_csv(io.BytesIO(raw_bytes))
        except Exception:
            raise HTTPException(
                status_code=400,
                detail="Invalid CSV file.",
            )

        if df.empty or len(df.columns) == 0:
            raise HTTPException(
                status_code=400,
                detail="Uploaded dataset is empty.",
            )

        return dataset_service.set_active_dataset(
            df=df,
            filename=filename,
            file_size=file_size,
            duplicate_column_names=duplicate_headers,
        )


upload_service = UploadService()