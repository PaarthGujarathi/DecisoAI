import math
import re
import pandas as pd

from app.services.quality_service import PLACEHOLDER_STRINGS, quality_service


SUPPORTED_CLEANING_ACTIONS = {
    "remove_duplicates",
    "fill_numeric_mean",
    "fill_numeric_median",
    "fill_categorical_mode",
    "remove_missing_rows",
    "convert_data_types",
    "standardize_categorical",
    "remove_empty_columns",
}


class CleaningService:
    """Applies non-destructive data cleaning operations on a copy of a DataFrame."""

    def _safe_val(self, val: object) -> object:
        if val is None or pd.isna(val):
            return None
        if isinstance(val, float) and (math.isnan(val) or math.isinf(val)):
            return None
        if hasattr(val, "item"):
            item_val = val.item()
            if isinstance(item_val, float) and (math.isnan(item_val) or math.isinf(item_val)):
                return None
            return item_val
        if isinstance(val, pd.Timestamp):
            return val.strftime("%Y-%m-%d")
        return val

    def _sanitize_rows(self, df: pd.DataFrame, limit: int = 10) -> list[dict]:
        head = df.head(limit)
        records = head.astype(object).where(pd.notnull(head), None).to_dict(orient="records")
        return [
            {str(k): self._safe_val(v) for k, v in row.items()}
            for row in records
        ]

    def _target_columns(
        self,
        df: pd.DataFrame,
        column: str | None,
        numeric_only: bool = False,
        categorical_only: bool = False,
    ) -> list[str]:
        if column:
            if column not in df.columns:
                raise ValueError(f"Column '{column}' does not exist in dataset.")
            return [column]
        if numeric_only:
            return [str(c) for c in df.select_dtypes(include="number").columns]
        if categorical_only:
            return [str(c) for c in df.select_dtypes(exclude="number").columns]
        return [str(c) for c in df.columns]

    def _run_pipeline(
        self,
        df: pd.DataFrame,
        actions: list[dict],
        column_mappings: dict[str, str] | None = None,
    ) -> tuple[pd.DataFrame, dict]:
        if not actions:
            raise ValueError("At least one cleaning action must be provided.")

        original_df = df.copy()
        cleaned = df.copy()

        quality_before = quality_service.analyze_quality(
            original_df, column_mappings=column_mappings
        )["overall_score"]

        rows_before = int(len(original_df))
        cols_before = int(len(original_df.columns))
        missing_before = int(original_df.isnull().sum().sum())
        duplicates_before = int(original_df.duplicated().sum()) if rows_before > 0 else 0

        action_summaries: list[dict] = []
        sample_changes: list[dict] = []
        cells_modified = 0

        for step in actions:
            action = step.get("action")
            column = step.get("column") or None
            if action not in SUPPORTED_CLEANING_ACTIONS:
                raise ValueError(f"Unsupported cleaning action: '{action}'.")

            step_modified = 0
            step_rows_removed = 0
            step_cols_removed = 0
            detail = ""

            if action == "remove_duplicates":
                before_n = len(cleaned)
                cleaned = cleaned.drop_duplicates().reset_index(drop=True)
                step_rows_removed = before_n - len(cleaned)
                detail = f"Removed {step_rows_removed} duplicate row(s)."

            elif action == "remove_empty_columns":
                empty_cols = [c for c in cleaned.columns if cleaned[c].dropna().empty]
                if column:
                    if column not in cleaned.columns:
                        raise ValueError(f"Column '{column}' does not exist in dataset.")
                    empty_cols = [column] if cleaned[column].dropna().empty else []
                if empty_cols:
                    cleaned = cleaned.drop(columns=empty_cols)
                    step_cols_removed = len(empty_cols)
                detail = (
                    f"Removed {step_cols_removed} empty column(s): {', '.join(empty_cols)}."
                    if empty_cols
                    else "No empty columns found to remove."
                )

            elif action in ("fill_numeric_mean", "fill_numeric_median"):
                strategy = "mean" if action == "fill_numeric_mean" else "median"
                targets = self._target_columns(cleaned, column, numeric_only=not bool(column))
                for col in targets:
                    numeric_series = pd.to_numeric(cleaned[col], errors="coerce")
                    if numeric_series.dropna().empty:
                        continue
                    fill_val = (
                        float(numeric_series.mean())
                        if strategy == "mean"
                        else float(numeric_series.median())
                    )
                    fill_val = round(fill_val, 2)
                    null_mask = cleaned[col].isna()
                    count = int(null_mask.sum())
                    if count > 0:
                        for idx in cleaned.index[null_mask][: max(0, 15 - len(sample_changes))]:
                            sample_changes.append({
                                "row_index": int(idx) + 1,
                                "column": col,
                                "before": None,
                                "after": fill_val,
                                "action": action,
                            })
                        cleaned[col] = numeric_series.fillna(fill_val)
                        step_modified += count
                detail = f"Filled {step_modified} missing numeric value(s) using column {strategy}."

            elif action == "fill_categorical_mode":
                targets = self._target_columns(cleaned, column, categorical_only=not bool(column))
                for col in targets:
                    non_null = cleaned[col].dropna()
                    if non_null.empty:
                        continue
                    mode_series = non_null.mode()
                    if mode_series.empty:
                        continue
                    mode_val = mode_series.iloc[0]
                    null_mask = cleaned[col].isna()
                    count = int(null_mask.sum())
                    if count > 0:
                        for idx in cleaned.index[null_mask][: max(0, 15 - len(sample_changes))]:
                            sample_changes.append({
                                "row_index": int(idx) + 1,
                                "column": col,
                                "before": None,
                                "after": self._safe_val(mode_val),
                                "action": action,
                            })
                        cleaned[col] = cleaned[col].fillna(mode_val)
                        step_modified += count
                detail = f"Filled {step_modified} missing categorical value(s) using mode."

            elif action == "remove_missing_rows":
                before_n = len(cleaned)
                if column:
                    if column not in cleaned.columns:
                        raise ValueError(f"Column '{column}' does not exist in dataset.")
                    cleaned = cleaned.dropna(subset=[column]).reset_index(drop=True)
                else:
                    cleaned = cleaned.dropna().reset_index(drop=True)
                step_rows_removed = before_n - len(cleaned)
                detail = f"Removed {step_rows_removed} row(s) containing missing values."

            elif action == "convert_data_types":
                targets = self._target_columns(cleaned, column, categorical_only=not bool(column))
                for col in targets:
                    if (pd.api.types.is_numeric_dtype(cleaned[col]) or pd.api.types.is_bool_dtype(cleaned[col])):
                        continue
                    raw_col = cleaned[col].copy()
                    str_vals = raw_col.astype(str).str.strip()
                    is_placeholder = raw_col.notna() & str_vals.str.lower().isin(PLACEHOLDER_STRINGS)

                    # Replace literal placeholder strings with NA first
                    if is_placeholder.any():
                        for idx in cleaned.index[is_placeholder][: max(0, 15 - len(sample_changes))]:
                            sample_changes.append({
                                "row_index": int(idx) + 1,
                                "column": col,
                                "before": self._safe_val(raw_col.loc[idx]),
                                "after": None,
                                "action": action,
                            })
                        cleaned.loc[is_placeholder, col] = pd.NA
                        step_modified += int(is_placeholder.sum())

                    non_null_after = cleaned[col].dropna()
                    if non_null_after.empty:
                        continue

                    # Try numeric conversion when >=60% values are numeric/currency-like
                    num_candidates = (
                        non_null_after.astype(str)
                        .str.strip()
                        .str.replace(r"[₹$,\s]", "", regex=True)
                    )
                    parsed_num = pd.to_numeric(num_candidates, errors="coerce")
                    if float(parsed_num.notna().mean()) >= 0.6:
                        full_cleaned = pd.to_numeric(
                            cleaned[col]
                            .where(cleaned[col].notna(), None)
                            .astype(str)
                            .str.strip()
                            .str.replace(r"[₹$,\s]", "", regex=True),
                            errors="coerce",
                        )
                        changed_mask = cleaned[col].notna() & (
                            cleaned[col].astype(str) != full_cleaned.astype(str)
                        )
                        for idx in cleaned.index[changed_mask][: max(0, 15 - len(sample_changes))]:
                            sample_changes.append({
                                "row_index": int(idx) + 1,
                                "column": col,
                                "before": self._safe_val(raw_col.loc[idx]),
                                "after": self._safe_val(full_cleaned.loc[idx]),
                                "action": action,
                            })
                        step_modified += int(changed_mask.sum())
                        cleaned[col] = full_cleaned
                        continue

                    # Try date standardization if role/name indicates date or >=60% parse as dates
                    role = (column_mappings or {}).get(col, "Unknown")
                    is_date_col = role == "Date" or any(
                        tok in col.lower() for tok in ("date", "month", "timestamp")
                    )
                    if is_date_col:
                        parsed_dates = pd.to_datetime(
                            cleaned[col], errors="coerce", format="mixed"
                        )
                        if float(parsed_dates.notna().mean()) >= 0.5:
                            formatted = parsed_dates.dt.strftime("%Y-%m-%d")
                            changed_mask = cleaned[col].notna() & (
                                cleaned[col].astype(str) != formatted.fillna("")
                            )
                            for idx in cleaned.index[changed_mask][: max(0, 15 - len(sample_changes))]:
                                sample_changes.append({
                                    "row_index": int(idx) + 1,
                                    "column": col,
                                    "before": self._safe_val(raw_col.loc[idx]),
                                    "after": self._safe_val(formatted.loc[idx]),
                                    "action": action,
                                })
                            step_modified += int(changed_mask.sum())
                            cleaned[col] = formatted

                detail = f"Converted/standardized data types across {step_modified} cell(s)."

            elif action == "standardize_categorical":
                targets = self._target_columns(cleaned, column, categorical_only=not bool(column))
                for col in targets:
                    if (pd.api.types.is_numeric_dtype(cleaned[col]) or pd.api.types.is_bool_dtype(cleaned[col])):
                        continue
                    role = (column_mappings or {}).get(col, "Unknown")
                    if role == "Date":
                        continue
                    raw_col = cleaned[col].copy()
                    non_null_mask = raw_col.notna()
                    if not non_null_mask.any():
                        continue

                    def normalize_cat(val: object) -> object:
                        if val is None or pd.isna(val):
                            return None
                        text = re.sub(r"\s+", " ", str(val).strip())
                        if text.lower() in PLACEHOLDER_STRINGS or text == "":
                            return None
                        return text.title()

                    new_col = raw_col.apply(normalize_cat)
                    changed_mask = raw_col.notna() & (
                        raw_col.astype(str) != new_col.fillna("").astype(str)
                    )
                    count = int(changed_mask.sum())
                    if count > 0:
                        for idx in cleaned.index[changed_mask][: max(0, 15 - len(sample_changes))]:
                            sample_changes.append({
                                "row_index": int(idx) + 1,
                                "column": col,
                                "before": self._safe_val(raw_col.loc[idx]),
                                "after": self._safe_val(new_col.loc[idx]),
                                "action": action,
                            })
                        cleaned[col] = new_col
                        step_modified += count
                detail = f"Standardized {step_modified} categorical value(s)."

            cells_modified += step_modified
            action_summaries.append({
                "action": action,
                "column": column,
                "rows_removed": step_rows_removed,
                "columns_removed": step_cols_removed,
                "cells_modified": step_modified,
                "detail": detail,
            })

        rows_after = int(len(cleaned))
        cols_after = int(len(cleaned.columns))
        missing_after = int(cleaned.isnull().sum().sum())
        duplicates_after = int(cleaned.duplicated().sum()) if rows_after > 0 else 0

        # Filter mappings to remaining columns
        remaining_mappings = {
            c: r for c, r in (column_mappings or {}).items() if c in cleaned.columns
        }
        quality_after = quality_service.analyze_quality(
            cleaned, column_mappings=remaining_mappings
        )["overall_score"]

        summary = {
            "rows_before": rows_before,
            "rows_after": rows_after,
            "rows_removed": rows_before - rows_after,
            "columns_before": cols_before,
            "columns_after": cols_after,
            "columns_removed": cols_before - cols_after,
            "cells_modified": cells_modified,
            "missing_before": missing_before,
            "missing_after": missing_after,
            "duplicates_before": duplicates_before,
            "duplicates_after": duplicates_after,
            "quality_score_before": quality_before,
            "quality_score_after": quality_after,
            "action_summaries": action_summaries,
            "sample_changes": sample_changes,
            "preview_rows": self._sanitize_rows(cleaned, limit=10),
            "preview_columns": [str(c) for c in cleaned.columns],
        }
        return cleaned, summary

    def preview_cleaning(
        self,
        df: pd.DataFrame,
        actions: list[dict],
        column_mappings: dict[str, str] | None = None,
    ) -> dict:
        _, summary = self._run_pipeline(df, actions, column_mappings=column_mappings)
        return summary

    def apply_cleaning(
        self,
        df: pd.DataFrame,
        actions: list[dict],
        column_mappings: dict[str, str] | None = None,
    ) -> tuple[pd.DataFrame, dict]:
        return self._run_pipeline(df, actions, column_mappings=column_mappings)


cleaning_service = CleaningService()
