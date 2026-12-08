from datetime import datetime, timezone
import json
import logging
import math
from pathlib import Path
import re
import uuid
import pandas as pd

from app.services.column_mapping_service import (
    SUPPORTED_ROLES,
    column_mapping_service,
)
from app.services.quality_service import quality_service
from app.services.cleaning_service import cleaning_service

logger = logging.getLogger(__name__)

UUID_PATTERN = re.compile(r"^[0-9a-fA-F-]{32,36}$")


class DatasetNotFoundError(Exception):
    """Raised when a requested dataset_id does not exist."""


class DatasetService:
    """Manages multi-dataset library persistence, profiling, quality, mappings, and cleaning."""

    def __init__(self) -> None:
        base_dir = Path(__file__).resolve().parents[2]
        self._storage_dir = base_dir / "uploads"
        self._files_dir = self._storage_dir / "files"
        self._library_path = self._storage_dir / "library.json"

        # Legacy single-dataset paths (for seamless auto-migration)
        self._legacy_csv_path = self._storage_dir / "active_dataset.csv"
        self._legacy_meta_path = self._storage_dir / "active_meta.json"

        self._df_cache: dict[str, pd.DataFrame] = {}
        self._ensure_library_initialized()

    def _ensure_storage_dirs(self) -> None:
        self._storage_dir.mkdir(parents=True, exist_ok=True)
        self._files_dir.mkdir(parents=True, exist_ok=True)

    def _safe_file_path(self, dataset_id: str) -> Path:
        if not UUID_PATTERN.match(dataset_id):
            raise ValueError("Invalid dataset identifier format.")
        candidate = (self._files_dir / f"{dataset_id}.csv").resolve()
        if candidate.parent != self._files_dir.resolve():
            raise ValueError("Unsafe file path detected.")
        return candidate

    def _read_library(self) -> dict:
        self._ensure_storage_dirs()
        if not self._library_path.exists():
            return {"active_dataset_id": None, "datasets": []}
        try:
            data = json.loads(self._library_path.read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                return {"active_dataset_id": None, "datasets": []}
            data.setdefault("active_dataset_id", None)
            data.setdefault("datasets", [])
            return data
        except Exception as exc:
            logger.warning("Failed to read library.json: %s", exc)
            return {"active_dataset_id": None, "datasets": []}

    def _write_library(self, library: dict) -> None:
        self._ensure_storage_dirs()
        self._library_path.write_text(json.dumps(library, indent=2), encoding="utf-8")

    def _ensure_library_initialized(self) -> None:
        """Auto-migrate legacy active_dataset.csv into multi-dataset library if needed."""
        self._ensure_storage_dirs()
        if self._library_path.exists():
            return

        if self._legacy_csv_path.exists() and self._legacy_meta_path.exists():
            try:
                df = pd.read_csv(self._legacy_csv_path)
                meta = json.loads(self._legacy_meta_path.read_text(encoding="utf-8"))
                dataset_id = meta.get("dataset_id") or str(uuid.uuid4())
                if not UUID_PATTERN.match(str(dataset_id)):
                    dataset_id = str(uuid.uuid4())
                filename = meta.get("filename") or "dataset.csv"
                file_size = meta.get("file_size") or self._legacy_csv_path.stat().st_size
                uploaded_at = meta.get("uploaded_at") or datetime.now(timezone.utc).isoformat()

                file_path = self._safe_file_path(dataset_id)
                df.to_csv(file_path, index=False)

                mapping_entries = column_mapping_service.infer_mappings(df)
                role_dict = column_mapping_service.build_role_dict(mapping_entries)
                quality_report = quality_service.analyze_quality(df, column_mappings=role_dict)
                completeness = self._calculate_quality(df)["completeness"]

                entry = {
                    "dataset_id": dataset_id,
                    "filename": filename,
                    "original_filename": filename,
                    "file_size": int(file_size),
                    "uploaded_at": uploaded_at,
                    "updated_at": uploaded_at,
                    "is_cleaned_copy": False,
                    "parent_dataset_id": None,
                    "rows": int(len(df)),
                    "columns": int(len(df.columns)),
                    "completeness": completeness,
                    "quality_score": quality_report["overall_score"],
                    "quality_severity": quality_report["severity"],
                    "manual_mappings": {},
                    "duplicate_column_names": [],
                }
                self._write_library({
                    "active_dataset_id": dataset_id,
                    "datasets": [entry],
                })
                self._df_cache[dataset_id] = df
                logger.info("Migrated legacy active dataset '%s' into dataset library.", filename)
            except Exception as exc:
                logger.warning("Failed to migrate legacy active dataset: %s", exc)

    def _safe_float(self, val: object, decimals: int = 2) -> float | None:
        if val is None or pd.isna(val):
            return None
        f = float(val)
        if not math.isfinite(f):
            return None
        return round(f, decimals)

    def _safe_cell(self, val: object) -> object:
        if val is None or pd.isna(val):
            return None
        if isinstance(val, float) and (math.isnan(val) or math.isinf(val)):
            return None
        if hasattr(val, "item"):
            item_val = val.item()
            if isinstance(item_val, float) and (math.isnan(item_val) or math.isinf(item_val)):
                return None
            return item_val
        return val

    def _sanitize_preview(self, df: pd.DataFrame, limit: int = 10) -> list[dict]:
        """Convert preview rows into JSON-safe Python dicts (replacing NaN/Inf with None)."""
        head = df.head(limit)
        records = head.astype(object).where(pd.notnull(head), None).to_dict(orient="records")
        return [
            {str(k): self._safe_cell(v) for k, v in row.items()}
            for row in records
        ]

    def _calculate_quality(self, df: pd.DataFrame) -> dict:
        total_cells = int(df.size)
        missing_cells = int(df.isnull().sum().sum())
        completeness = (
            round((1 - missing_cells / total_cells) * 100, 2)
            if total_cells > 0
            else 0.0
        )

        return {
            "duplicate_rows": int(df.duplicated().sum()) if len(df) > 0 else 0,
            "missing_cells": missing_cells,
            "completeness": float(completeness),
        }

    def profile_dataset(self, df: pd.DataFrame) -> dict:
        """Generate basic metadata for an uploaded dataset."""
        numeric_columns = df.select_dtypes(include="number").columns.tolist()
        categorical_columns = df.select_dtypes(exclude="number").columns.tolist()
        missing_values = {
            str(col): int(count)
            for col, count in df.isnull().sum().to_dict().items()
        }

        return {
            "rows": int(len(df)),
            "columns": int(len(df.columns)),
            "column_names": [str(col) for col in df.columns.tolist()],
            "numeric_columns": [str(col) for col in numeric_columns],
            "categorical_columns": [str(col) for col in categorical_columns],
            "missing_values": missing_values,
            "quality": self._calculate_quality(df),
        }

    def _load_df(self, dataset_id: str) -> pd.DataFrame:
        if dataset_id in self._df_cache:
            return self._df_cache[dataset_id]
        file_path = self._safe_file_path(dataset_id)
        if not file_path.exists():
            raise DatasetNotFoundError(f"Dataset file for '{dataset_id}' not found.")
        df = pd.read_csv(file_path)
        self._df_cache[dataset_id] = df
        return df

    def _find_entry(self, library: dict, dataset_id: str) -> dict:
        for entry in library["datasets"]:
            if entry["dataset_id"] == dataset_id:
                return entry
        raise DatasetNotFoundError(f"Dataset '{dataset_id}' not found in library.")

    def _build_detailed_profile(self, df: pd.DataFrame, entry: dict, active_id: str | None) -> dict:
        base_profile = self.profile_dataset(df)
        manual_mappings = entry.get("manual_mappings") or {}
        mapping_entries = column_mapping_service.infer_mappings(df, manual_overrides=manual_mappings)
        role_dict = column_mapping_service.build_role_dict(mapping_entries)

        quality_report = quality_service.analyze_quality(
            df,
            column_mappings=role_dict,
            duplicate_column_names=entry.get("duplicate_column_names") or [],
        )

        # Data types & unique value counts
        data_types: dict[str, str] = {}
        unique_counts: dict[str, int] = {}
        for col in df.columns:
            col_name = str(col)
            dtype_str = str(df[col].dtype)
            if pd.api.types.is_integer_dtype(df[col]):
                data_types[col_name] = "Integer"
            elif pd.api.types.is_float_dtype(df[col]):
                data_types[col_name] = "Decimal"
            elif pd.api.types.is_bool_dtype(df[col]):
                data_types[col_name] = "Boolean"
            elif role_dict.get(col_name) == "Date":
                data_types[col_name] = "Date / Time"
            else:
                data_types[col_name] = f"Text ({dtype_str})" if dtype_str == "object" else dtype_str
            unique_counts[col_name] = int(df[col].dropna().nunique())

        # Numerical summary statistics
        numeric_stats: list[dict] = []
        for col_name in base_profile["numeric_columns"]:
            series = pd.to_numeric(df[col_name], errors="coerce")
            non_null = series.dropna()
            missing = int(series.isna().sum())
            outliers_count = 0
            if len(non_null) >= 5:
                q1 = float(non_null.quantile(0.25))
                q3 = float(non_null.quantile(0.75))
                iqr = q3 - q1
                if iqr > 0:
                    outliers_count = int(
                        ((non_null < q1 - 1.5 * iqr) | (non_null > q3 + 1.5 * iqr)).sum()
                    )
            numeric_stats.append({
                "column": col_name,
                "count": int(len(non_null)),
                "missing": missing,
                "mean": self._safe_float(non_null.mean()) if not non_null.empty else None,
                "median": self._safe_float(non_null.median()) if not non_null.empty else None,
                "std": self._safe_float(non_null.std()) if len(non_null) > 1 else (0.0 if len(non_null) == 1 else None),
                "min": self._safe_float(non_null.min()) if not non_null.empty else None,
                "q25": self._safe_float(non_null.quantile(0.25)) if not non_null.empty else None,
                "q75": self._safe_float(non_null.quantile(0.75)) if not non_null.empty else None,
                "max": self._safe_float(non_null.max()) if not non_null.empty else None,
                "outliers_count": outliers_count,
            })

        # Categorical distributions (skip Date columns)
        categorical_distributions: list[dict] = []
        for col_name in base_profile["categorical_columns"]:
            if role_dict.get(col_name) == "Date":
                continue
            series = df[col_name]
            missing = int(series.isna().sum())
            non_null = series.dropna().astype(str).str.strip()
            non_null = non_null[non_null != ""]
            total_valid = len(non_null)
            top_values: list[dict] = []
            if total_valid > 0:
                vc = non_null.value_counts().head(8)
                for val, cnt in vc.items():
                    top_values.append({
                        "value": str(val),
                        "count": int(cnt),
                        "percentage": round((int(cnt) / total_valid) * 100, 1),
                    })
            categorical_distributions.append({
                "column": col_name,
                "unique_count": int(non_null.nunique()) if total_valid > 0 else 0,
                "missing": missing,
                "top_values": top_values,
            })

        # Date ranges
        date_ranges: list[dict] = []
        for col in df.columns:
            col_name = str(col)
            if role_dict.get(col_name) == "Date":
                non_null = df[col].dropna()
                if non_null.empty:
                    continue
                parsed = pd.to_datetime(non_null, errors="coerce", format="mixed")
                valid = parsed.dropna()
                date_ranges.append({
                    "column": col_name,
                    "min_date": valid.min().strftime("%Y-%m-%d") if not valid.empty else None,
                    "max_date": valid.max().strftime("%Y-%m-%d") if not valid.empty else None,
                    "valid_count": int(len(valid)),
                    "invalid_count": int(parsed.isna().sum()),
                })

        return {
            "dataset_id": entry["dataset_id"],
            "filename": entry["filename"],
            "original_filename": entry.get("original_filename") or entry["filename"],
            "file_size": entry.get("file_size"),
            "uploaded_at": entry["uploaded_at"],
            "updated_at": entry.get("updated_at") or entry["uploaded_at"],
            "is_active": entry["dataset_id"] == active_id,
            "is_cleaned_copy": bool(entry.get("is_cleaned_copy", False)),
            "parent_dataset_id": entry.get("parent_dataset_id"),
            "preview": self._sanitize_preview(df, limit=10),
            **base_profile,
            "data_types": data_types,
            "unique_counts": unique_counts,
            "numeric_stats": numeric_stats,
            "categorical_distributions": categorical_distributions,
            "date_ranges": date_ranges,
            "quality_report": quality_report,
            "column_mappings": mapping_entries,
            "supported_roles": SUPPORTED_ROLES,
        }

    def set_active_dataset(
        self,
        df: pd.DataFrame,
        filename: str,
        file_size: int | None = None,
        duplicate_column_names: list[str] | None = None,
        is_cleaned_copy: bool = False,
        parent_dataset_id: str | None = None,
        manual_mappings: dict[str, str] | None = None,
        set_active: bool = True,
    ) -> dict:
        """Profile and persist a new dataset into the library."""
        dataset_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        file_path = self._safe_file_path(dataset_id)

        df_copy = df.copy()
        df_copy.to_csv(file_path, index=False)
        self._df_cache[dataset_id] = df_copy

        actual_size = int(file_size) if file_size is not None else int(file_path.stat().st_size)

        mapping_entries = column_mapping_service.infer_mappings(
            df_copy, manual_overrides=manual_mappings
        )
        role_dict = column_mapping_service.build_role_dict(mapping_entries)
        quality_report = quality_service.analyze_quality(
            df_copy,
            column_mappings=role_dict,
            duplicate_column_names=duplicate_column_names or [],
        )
        completeness = self._calculate_quality(df_copy)["completeness"]

        entry = {
            "dataset_id": dataset_id,
            "filename": filename,
            "original_filename": filename,
            "file_size": actual_size,
            "uploaded_at": now,
            "updated_at": now,
            "is_cleaned_copy": is_cleaned_copy,
            "parent_dataset_id": parent_dataset_id,
            "rows": int(len(df_copy)),
            "columns": int(len(df_copy.columns)),
            "completeness": completeness,
            "quality_score": quality_report["overall_score"],
            "quality_severity": quality_report["severity"],
            "manual_mappings": manual_mappings or {},
            "duplicate_column_names": duplicate_column_names or [],
        }

        library = self._read_library()
        library["datasets"].insert(0, entry)
        if set_active or not library.get("active_dataset_id"):
            library["active_dataset_id"] = dataset_id
        self._write_library(library)

        return self._build_detailed_profile(df_copy, entry, library["active_dataset_id"])

    def list_datasets(self) -> dict:
        library = self._read_library()
        active_id = library.get("active_dataset_id")
        items = [
            {
                "dataset_id": entry["dataset_id"],
                "filename": entry["filename"],
                "original_filename": entry.get("original_filename") or entry["filename"],
                "file_size": entry.get("file_size"),
                "uploaded_at": entry["uploaded_at"],
                "updated_at": entry.get("updated_at") or entry["uploaded_at"],
                "rows": int(entry["rows"]),
                "columns": int(entry["columns"]),
                "completeness": float(entry.get("completeness", 100.0)),
                "quality_score": float(entry.get("quality_score", 100.0)),
                "quality_severity": entry.get("quality_severity", "Good"),
                "is_active": entry["dataset_id"] == active_id,
                "is_cleaned_copy": bool(entry.get("is_cleaned_copy", False)),
                "parent_dataset_id": entry.get("parent_dataset_id"),
            }
            for entry in library["datasets"]
        ]
        return {
            "active_dataset_id": active_id,
            "datasets": items,
        }

    def get_dataset_detail(self, dataset_id: str) -> dict:
        library = self._read_library()
        entry = self._find_entry(library, dataset_id)
        df = self._load_df(dataset_id)
        return self._build_detailed_profile(df, entry, library.get("active_dataset_id"))

    def activate_dataset(self, dataset_id: str) -> dict:
        library = self._read_library()
        entry = self._find_entry(library, dataset_id)
        df = self._load_df(dataset_id)
        library["active_dataset_id"] = dataset_id
        self._write_library(library)
        return self._build_detailed_profile(df, entry, dataset_id)

    def rename_dataset(self, dataset_id: str, new_name: str) -> dict:
        cleaned_name = re.sub(r"[\r\n\t]+", " ", new_name).strip()
        if not cleaned_name:
            raise ValueError("Dataset name cannot be empty.")
        if not cleaned_name.lower().endswith(".csv"):
            cleaned_name = f"{cleaned_name}.csv"

        library = self._read_library()
        entry = self._find_entry(library, dataset_id)
        entry["filename"] = cleaned_name
        entry["updated_at"] = datetime.now(timezone.utc).isoformat()
        self._write_library(library)

        df = self._load_df(dataset_id)
        return self._build_detailed_profile(df, entry, library.get("active_dataset_id"))

    def delete_dataset(self, dataset_id: str) -> dict:
        library = self._read_library()
        entry = self._find_entry(library, dataset_id)
        library["datasets"] = [
            d for d in library["datasets"] if d["dataset_id"] != dataset_id
        ]

        # Delete stored CSV safely
        file_path = self._safe_file_path(dataset_id)
        if file_path.exists():
            file_path.unlink(missing_ok=True)
        self._df_cache.pop(dataset_id, None)

        # If the deleted dataset was active, activate the next most recent dataset or None
        if library.get("active_dataset_id") == dataset_id:
            if library["datasets"]:
                library["active_dataset_id"] = library["datasets"][0]["dataset_id"]
            else:
                library["active_dataset_id"] = None

        self._write_library(library)
        return {
            "deleted_dataset_id": dataset_id,
            "deleted_filename": entry["filename"],
            "active_dataset_id": library.get("active_dataset_id"),
        }

    def update_mappings(self, dataset_id: str, mappings: dict[str, str]) -> dict:
        library = self._read_library()
        entry = self._find_entry(library, dataset_id)
        df = self._load_df(dataset_id)

        valid_cols = {str(c) for c in df.columns}
        sanitized_overrides: dict[str, str] = {}
        for col, role in mappings.items():
            if col not in valid_cols:
                raise ValueError(f"Unknown column '{col}'.")
            if role not in SUPPORTED_ROLES:
                raise ValueError(f"Unsupported role '{role}'.")
            sanitized_overrides[col] = role

        entry["manual_mappings"] = sanitized_overrides
        entry["updated_at"] = datetime.now(timezone.utc).isoformat()

        # Recompute quality score with updated mappings
        mapping_entries = column_mapping_service.infer_mappings(df, manual_overrides=sanitized_overrides)
        role_dict = column_mapping_service.build_role_dict(mapping_entries)
        quality_report = quality_service.analyze_quality(
            df,
            column_mappings=role_dict,
            duplicate_column_names=entry.get("duplicate_column_names") or [],
        )
        entry["quality_score"] = quality_report["overall_score"]
        entry["quality_severity"] = quality_report["severity"]
        self._write_library(library)

        return self._build_detailed_profile(df, entry, library.get("active_dataset_id"))

    def get_quality_report(self, dataset_id: str) -> dict:
        detail = self.get_dataset_detail(dataset_id)
        return detail["quality_report"]

    def get_paginated_preview(
        self,
        dataset_id: str,
        page: int = 1,
        page_size: int = 25,
        search: str | None = None,
        column: str | None = None,
    ) -> dict:
        library = self._read_library()
        self._find_entry(library, dataset_id)
        df = self._load_df(dataset_id)

        filtered = df
        if search and search.strip():
            term = search.strip().lower()
            if column and column in df.columns:
                mask = df[column].astype(str).str.lower().str.contains(term, regex=False, na=False)
            else:
                mask = pd.Series(False, index=df.index)
                for c in df.columns:
                    mask = mask | df[c].astype(str).str.lower().str.contains(term, regex=False, na=False)
            filtered = df[mask]

        total_rows = int(len(df))
        total_matching = int(len(filtered))
        safe_page_size = max(1, min(page_size, 100))
        total_pages = max(1, math.ceil(total_matching / safe_page_size))
        safe_page = max(1, min(page, total_pages))

        start = (safe_page - 1) * safe_page_size
        end = start + safe_page_size
        page_slice = filtered.iloc[start:end]
        records = page_slice.astype(object).where(pd.notnull(page_slice), None).to_dict(orient="records")
        rows = [
            {str(k): self._safe_cell(v) for k, v in row.items()}
            for row in records
        ]

        return {
            "dataset_id": dataset_id,
            "column_names": [str(c) for c in df.columns],
            "rows": rows,
            "total_rows": total_rows,
            "total_matching": total_matching,
            "page": safe_page,
            "page_size": safe_page_size,
            "total_pages": total_pages,
        }

    def _resolve_role_dict(self, df: pd.DataFrame, entry: dict) -> dict[str, str]:
        mapping_entries = column_mapping_service.infer_mappings(
            df, manual_overrides=entry.get("manual_mappings") or {}
        )
        return column_mapping_service.build_role_dict(mapping_entries)

    def preview_cleaning(self, dataset_id: str, actions: list[dict]) -> dict:
        library = self._read_library()
        entry = self._find_entry(library, dataset_id)
        df = self._load_df(dataset_id)
        role_dict = self._resolve_role_dict(df, entry)
        return cleaning_service.preview_cleaning(df, actions, column_mappings=role_dict)

    def apply_cleaning(
        self,
        dataset_id: str,
        actions: list[dict],
        new_name: str | None = None,
        set_active: bool = True,
    ) -> dict:
        library = self._read_library()
        entry = self._find_entry(library, dataset_id)
        df = self._load_df(dataset_id)
        role_dict = self._resolve_role_dict(df, entry)

        cleaned_df, summary = cleaning_service.apply_cleaning(
            df, actions, column_mappings=role_dict
        )

        if cleaned_df.empty or len(cleaned_df.columns) == 0:
            raise ValueError("Cleaning operations resulted in an empty dataset.")

        base_name = entry["filename"]
        if base_name.lower().endswith(".csv"):
            base_stem = base_name[:-4]
        else:
            base_stem = base_name

        if new_name and new_name.strip():
            target_name = re.sub(r"[\r\n\t]+", " ", new_name).strip()
            if not target_name.lower().endswith(".csv"):
                target_name = f"{target_name}.csv"
        else:
            target_name = f"{base_stem}_cleaned.csv"

        # Carry over manual mappings for columns that still exist
        preserved_mappings = {
            c: r
            for c, r in (entry.get("manual_mappings") or {}).items()
            if c in cleaned_df.columns
        }

        cleaned_detail = self.set_active_dataset(
            df=cleaned_df,
            filename=target_name,
            file_size=None,
            duplicate_column_names=[],
            is_cleaned_copy=True,
            parent_dataset_id=dataset_id,
            manual_mappings=preserved_mappings,
            set_active=set_active,
        )

        return {
            "cleaned_dataset": cleaned_detail,
            "summary": summary,
        }

    def get_dataset_csv_path(self, dataset_id: str) -> tuple[Path, str]:
        library = self._read_library()
        entry = self._find_entry(library, dataset_id)
        file_path = self._safe_file_path(dataset_id)
        if not file_path.exists():
            raise DatasetNotFoundError("Stored CSV file not found.")
        safe_download_name = re.sub(r"[^A-Za-z0-9._-]+", "_", entry["filename"])
        if not safe_download_name.lower().endswith(".csv"):
            safe_download_name += ".csv"
        return file_path, safe_download_name

    # Compatibility methods used by /upload/active and /analytics/dashboard
    def get_active_dataset(self) -> tuple[pd.DataFrame, dict] | None:
        """Retrieve the active dataset DataFrame and detailed metadata."""
        library = self._read_library()
        active_id = library.get("active_dataset_id")
        if not active_id:
            return None
        try:
            entry = self._find_entry(library, active_id)
            df = self._load_df(active_id)
            detail = self._build_detailed_profile(df, entry, active_id)
            return df, detail
        except Exception as exc:
            logger.warning("Failed to load active dataset '%s': %s", active_id, exc)
            return None

    def get_active_profile(self) -> dict | None:
        active = self.get_active_dataset()
        return active[1] if active is not None else None

    def clear_active_dataset(self) -> None:
        """Deactivate the currently active dataset (and clear legacy paths if any)."""
        library = self._read_library()
        library["active_dataset_id"] = None
        self._write_library(library)
        if self._legacy_csv_path.exists():
            self._legacy_csv_path.unlink(missing_ok=True)
        if self._legacy_meta_path.exists():
            self._legacy_meta_path.unlink(missing_ok=True)


dataset_service = DatasetService()