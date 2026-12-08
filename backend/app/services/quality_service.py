import math
import re
import pandas as pd


PLACEHOLDER_STRINGS = {
    "na",
    "n/a",
    "null",
    "none",
    "nan",
    "--",
    "-",
    "?",
    "unknown",
    "tbd",
    "missing",
    "error",
    "#n/a",
    "#value!",
}

NON_NEGATIVE_ROLES = {
    "Revenue",
    "Cost",
    "Quantity",
    "Salary",
    "Inventory",
    "Marketing Spend",
    "Rating",
}


class QualityService:
    """Performs comprehensive data quality diagnostics and transparent 0-100 scoring."""

    def _is_numeric(self, series: pd.Series) -> bool:
        return bool(
            pd.api.types.is_numeric_dtype(series)
            and not pd.api.types.is_bool_dtype(series)
        )

    def analyze_quality(
        self,
        df: pd.DataFrame,
        column_mappings: dict[str, str] | None = None,
        duplicate_column_names: list[str] | None = None,
    ) -> dict:
        mappings = column_mappings or {}
        dup_col_names = duplicate_column_names or []
        total_rows = int(len(df))
        total_cols = int(len(df.columns))
        total_cells = int(df.size)

        issues: list[dict] = []
        confirmed_invalid_cells = 0
        consistent_columns = 0

        # 1. Duplicate column names
        if dup_col_names:
            issues.append({
                "issue_id": "duplicate_column_names",
                "column": ", ".join(dup_col_names),
                "issue_type": "duplicate_column_names",
                "affected_count": len(dup_col_names),
                "affected_pct": round((len(dup_col_names) / max(total_cols, 1)) * 100, 2),
                "severity": "Critical",
                "is_confirmed_error": True,
                "title": "Duplicate Column Names Detected",
                "description": (
                    f"Found {len(dup_col_names)} duplicate column header(s): "
                    f"{', '.join(dup_col_names)}. Duplicate headers can cause ambiguous schema mapping."
                ),
                "recommended_action": "Rename duplicate columns in the source CSV so every column is unique.",
                "available_actions": [],
            })

        # 2. Duplicate rows
        dup_rows = int(df.duplicated().sum()) if total_rows > 0 else 0
        dup_row_pct = round((dup_rows / total_rows) * 100, 2) if total_rows > 0 else 0.0
        if dup_rows > 0:
            issues.append({
                "issue_id": "duplicate_rows",
                "column": None,
                "issue_type": "duplicate_rows",
                "affected_count": dup_rows,
                "affected_pct": dup_row_pct,
                "severity": "Critical" if dup_row_pct >= 10 else "Warning",
                "is_confirmed_error": True,
                "title": f"{dup_rows} Duplicate Row(s) Found",
                "description": (
                    f"{dup_rows} exact duplicate rows ({dup_row_pct}% of dataset) "
                    "can inflate sum metrics such as Revenue and Units Sold."
                ),
                "recommended_action": "Remove duplicate rows using a cleaned copy.",
                "available_actions": ["remove_duplicates"],
            })

        # 3. Per-column diagnostics
        total_missing_cells = int(df.isnull().sum().sum())
        missing_value_pct = round((total_missing_cells / total_cells) * 100, 2) if total_cells > 0 else 0.0
        empty_columns: list[str] = []
        constant_columns: list[str] = []

        for col in df.columns:
            col_name = str(col)
            series = df[col]
            role = mappings.get(col_name, "Unknown")
            null_count = int(series.isnull().sum())
            non_null = series.dropna()
            non_null_count = int(len(non_null))

            # Empty column check
            if non_null_count == 0:
                empty_columns.append(col_name)
                issues.append({
                    "issue_id": f"empty_{col_name}",
                    "column": col_name,
                    "issue_type": "empty_column",
                    "affected_count": total_rows,
                    "affected_pct": 100.0 if total_rows > 0 else 0.0,
                    "severity": "Critical",
                    "is_confirmed_error": True,
                    "title": f"Empty Column: {col_name}",
                    "description": f"Column '{col_name}' contains no non-null values.",
                    "recommended_action": "Remove empty column.",
                    "available_actions": ["remove_empty_columns"],
                })
                continue

            # Missing values in column
            if null_count > 0:
                col_missing_pct = round((null_count / total_rows) * 100, 2) if total_rows > 0 else 0.0
                is_num = self._is_numeric(series)
                actions = (
                    ["fill_numeric_mean", "fill_numeric_median", "remove_missing_rows"]
                    if is_num
                    else ["fill_categorical_mode", "remove_missing_rows"]
                )
                issues.append({
                    "issue_id": f"missing_{col_name}",
                    "column": col_name,
                    "issue_type": "missing_values",
                    "affected_count": null_count,
                    "affected_pct": col_missing_pct,
                    "severity": "Critical" if col_missing_pct >= 25 else "Warning",
                    "is_confirmed_error": True,
                    "title": f"Missing Values in '{col_name}'",
                    "description": f"{null_count} missing cells ({col_missing_pct}% of rows) detected.",
                    "recommended_action": (
                        "Fill missing numeric values with median/mean or drop incomplete rows."
                        if is_num
                        else "Fill missing categorical values with mode or drop incomplete rows."
                    ),
                    "available_actions": actions,
                })

            # Constant-value column check
            if total_rows > 1 and non_null.nunique() == 1:
                constant_columns.append(col_name)
                issues.append({
                    "issue_id": f"constant_{col_name}",
                    "column": col_name,
                    "issue_type": "constant_column",
                    "affected_count": non_null_count,
                    "affected_pct": round((non_null_count / total_rows) * 100, 2),
                    "severity": "Warning",
                    "is_confirmed_error": False,
                    "title": f"Constant-Value Column: '{col_name}'",
                    "description": (
                        f"All {non_null_count} non-null values equal '{non_null.iloc[0]}'. "
                        "This may be intentional (e.g., single currency/branch) or uninformative for modeling."
                    ),
                    "recommended_action": "Review whether this constant column adds analytical value.",
                    "available_actions": [],
                })

            col_has_type_inconsistency = False

            # Placeholder / malformed text check on object columns
            if not self._is_numeric(series) and not pd.api.types.is_bool_dtype(series):
                str_vals = non_null.astype(str).str.strip()
                placeholder_mask = str_vals.str.lower().isin(PLACEHOLDER_STRINGS)
                placeholder_count = int(placeholder_mask.sum())
                if placeholder_count > 0:
                    confirmed_invalid_cells += placeholder_count
                    col_has_type_inconsistency = True
                    issues.append({
                        "issue_id": f"malformed_placeholder_{col_name}",
                        "column": col_name,
                        "issue_type": "malformed_records",
                        "affected_count": placeholder_count,
                        "affected_pct": round((placeholder_count / total_rows) * 100, 2),
                        "severity": "Warning",
                        "is_confirmed_error": True,
                        "title": f"Placeholder / Malformed Strings in '{col_name}'",
                        "description": (
                            f"Detected {placeholder_count} cell(s) using placeholder text "
                            "(e.g. 'N/A', 'null', '--', '?') instead of actual missing values."
                        ),
                        "recommended_action": "Convert data types or standardize values to treat placeholders as null.",
                        "available_actions": ["convert_data_types", "standardize_categorical"],
                    })

                # Invalid data types: mostly-numeric text column with invalid entries
                cleaned_num_str = str_vals.str.replace(r"[₹$,\s]", "", regex=True)
                parsed_nums = pd.to_numeric(cleaned_num_str, errors="coerce")
                num_ratio = float(parsed_nums.notna().mean())
                if 0.6 <= num_ratio < 1.0:
                    bad_type_count = int(parsed_nums.isna().sum())
                    confirmed_invalid_cells += bad_type_count
                    col_has_type_inconsistency = True
                    issues.append({
                        "issue_id": f"invalid_type_{col_name}",
                        "column": col_name,
                        "issue_type": "invalid_data_types",
                        "affected_count": bad_type_count,
                        "affected_pct": round((bad_type_count / total_rows) * 100, 2),
                        "severity": "Critical" if bad_type_count / max(total_rows, 1) > 0.1 else "Warning",
                        "is_confirmed_error": True,
                        "title": f"Mixed / Invalid Numeric Values in '{col_name}'",
                        "description": (
                            f"{int(num_ratio * 100)}% of values parse as numbers, but {bad_type_count} value(s) "
                            "contain non-numeric text or currency formatting."
                        ),
                        "recommended_action": "Convert column to numeric data type (coercing invalid values).",
                        "available_actions": ["convert_data_types"],
                    })
                elif num_ratio == 1.0:
                    col_has_type_inconsistency = True
                    issues.append({
                        "issue_id": f"string_stored_numeric_{col_name}",
                        "column": col_name,
                        "issue_type": "invalid_data_types",
                        "affected_count": non_null_count,
                        "affected_pct": round((non_null_count / total_rows) * 100, 2),
                        "severity": "Warning",
                        "is_confirmed_error": False,
                        "title": f"Numeric Values Stored as Text in '{col_name}'",
                        "description": (
                            f"Column '{col_name}' contains formatted numeric text (e.g. currency symbols or commas)."
                        ),
                        "recommended_action": "Convert column to numeric type for accurate calculations.",
                        "available_actions": ["convert_data_types"],
                    })

                # Invalid date values check
                is_date_candidate = role == "Date" or any(
                    tok in col_name.lower() for tok in ("date", "month", "timestamp")
                )
                if is_date_candidate and num_ratio < 0.8:
                    parsed_dates = pd.to_datetime(str_vals, errors="coerce", format="mixed")
                    invalid_dates = int(parsed_dates.isna().sum())
                    if invalid_dates > 0:
                        confirmed_invalid_cells += invalid_dates
                        col_has_type_inconsistency = True
                        issues.append({
                            "issue_id": f"invalid_dates_{col_name}",
                            "column": col_name,
                            "issue_type": "invalid_dates",
                            "affected_count": invalid_dates,
                            "affected_pct": round((invalid_dates / total_rows) * 100, 2),
                            "severity": "Critical" if invalid_dates / max(total_rows, 1) > 0.1 else "Warning",
                            "is_confirmed_error": True,
                            "title": f"Invalid Date Values in '{col_name}'",
                            "description": f"{invalid_dates} record(s) in '{col_name}' failed date parsing.",
                            "recommended_action": "Convert column to standard datetime format or correct malformed dates.",
                            "available_actions": ["convert_data_types"],
                        })

                # Inconsistent categorical casing/whitespace check
                if role != "Date" and num_ratio < 0.6 and non_null.nunique() <= max(50, int(total_rows * 0.5)):
                    raw_unique = int(non_null.astype(str).nunique())
                    normalized_vals = non_null.astype(str).str.strip().apply(
                        lambda v: re.sub(r"\s+", " ", v).lower()
                    )
                    norm_unique = int(normalized_vals.nunique())
                    if raw_unique > norm_unique:
                        inconsistent_groups = raw_unique - norm_unique
                        # Count affected rows that differ from canonical title/trimmed form
                        canonical_vals = non_null.astype(str).str.strip().apply(
                            lambda v: re.sub(r"\s+", " ", v).title()
                        )
                        diff_count = int((non_null.astype(str) != canonical_vals).sum())
                        issues.append({
                            "issue_id": f"inconsistent_cat_{col_name}",
                            "column": col_name,
                            "issue_type": "inconsistent_categorical",
                            "affected_count": max(diff_count, inconsistent_groups),
                            "affected_pct": round((max(diff_count, inconsistent_groups) / max(total_rows, 1)) * 100, 2),
                            "severity": "Warning",
                            "is_confirmed_error": False,
                            "title": f"Inconsistent Categorical Formatting in '{col_name}'",
                            "description": (
                                f"Found {inconsistent_groups} value variant(s) differing only in casing or whitespace "
                                "(e.g. 'north' vs 'North' or trailing spaces)."
                            ),
                            "recommended_action": "Standardize categorical values (trim whitespace & normalize casing).",
                            "available_actions": ["standardize_categorical"],
                        })

            if not col_has_type_inconsistency:
                consistent_columns += 1

            # Numeric checks: negative values & statistical outliers
            if pd.api.types.is_bool_dtype(series):
                numeric_vals = pd.Series(dtype="float64")
            elif self._is_numeric(series):
                numeric_vals = series.dropna()
            else:
                numeric_vals = pd.to_numeric(
                    non_null.astype(str).str.replace(r"[₹$,\s]", "", regex=True),
                    errors="coerce",
                ).dropna()

            if len(numeric_vals) > 0:
                # Negative values in potentially inappropriate numeric fields
                is_non_neg_candidate = role in NON_NEGATIVE_ROLES or any(
                    tok in col_name.lower()
                    for tok in ("revenue", "cost", "price", "qty", "quantity", "units", "salary", "inventory", "spend", "rating")
                )
                if is_non_neg_candidate:
                    neg_count = int((numeric_vals < 0).sum())
                    if neg_count > 0:
                        issues.append({
                            "issue_id": f"negative_{col_name}",
                            "column": col_name,
                            "issue_type": "negative_values",
                            "affected_count": neg_count,
                            "affected_pct": round((neg_count / total_rows) * 100, 2),
                            "severity": "Warning",
                            "is_confirmed_error": False,
                            "title": f"Negative Values in '{col_name}' (Potential Issue)",
                            "description": (
                                f"{neg_count} negative value(s) found in '{col_name}'. "
                                "This could represent refunds, returns, or credit adjustments rather than an error."
                            ),
                            "recommended_action": "Verify whether negative values represent returns/credits before filtering.",
                            "available_actions": [],
                        })

                # Rating bounds check (suspicious if > 5 or < 0)
                if role == "Rating" or "rating" in col_name.lower():
                    out_of_range = int(((numeric_vals < 0) | (numeric_vals > 5)).sum())
                    if out_of_range > 0:
                        confirmed_invalid_cells += out_of_range
                        issues.append({
                            "issue_id": f"rating_bounds_{col_name}",
                            "column": col_name,
                            "issue_type": "suspicious_records",
                            "affected_count": out_of_range,
                            "affected_pct": round((out_of_range / total_rows) * 100, 2),
                            "severity": "Warning",
                            "is_confirmed_error": True,
                            "title": f"Out-of-Range Rating Values in '{col_name}'",
                            "description": f"{out_of_range} rating value(s) lie outside the expected 0–5 scale.",
                            "recommended_action": "Inspect out-of-range rating records in preview.",
                            "available_actions": [],
                        })

                # Statistical outliers via IQR (potential issue, not confirmed error)
                if len(numeric_vals) >= 5:
                    q1 = float(numeric_vals.quantile(0.25))
                    q3 = float(numeric_vals.quantile(0.75))
                    iqr = q3 - q1
                    if iqr > 0:
                        lower = q1 - 1.5 * iqr
                        upper = q3 + 1.5 * iqr
                        outlier_count = int(((numeric_vals < lower) | (numeric_vals > upper)).sum())
                        if outlier_count > 0:
                            issues.append({
                                "issue_id": f"outliers_{col_name}",
                                "column": col_name,
                                "issue_type": "outliers",
                                "affected_count": outlier_count,
                                "affected_pct": round((outlier_count / total_rows) * 100, 2),
                                "severity": "Warning",
                                "is_confirmed_error": False,
                                "title": f"Statistical Outliers in '{col_name}' (Potential Issue)",
                                "description": (
                                    f"Detected {outlier_count} IQR outlier(s) outside "
                                    f"[{round(lower, 2)}, {round(upper, 2)}]. Outliers may be valid high-volume transactions."
                                ),
                                "recommended_action": "Review outlier records to confirm whether they are genuine spikes or data entry errors.",
                                "available_actions": [],
                            })

        # 4. Suspicious rows with >50% missing fields
        if total_rows > 0 and total_cols >= 3:
            row_missing_ratio = df.isnull().sum(axis=1) / total_cols
            sparse_rows = int((row_missing_ratio > 0.5).sum())
            if sparse_rows > 0:
                issues.append({
                    "issue_id": "sparse_rows",
                    "column": None,
                    "issue_type": "suspicious_records",
                    "affected_count": sparse_rows,
                    "affected_pct": round((sparse_rows / total_rows) * 100, 2),
                    "severity": "Warning",
                    "is_confirmed_error": False,
                    "title": f"{sparse_rows} Sparse / Incomplete Record(s)",
                    "description": f"{sparse_rows} row(s) are missing more than half of their column values.",
                    "recommended_action": "Inspect sparse rows or remove rows with missing values.",
                    "available_actions": ["remove_missing_rows"],
                })

        # 5. Transparent 0-100 Score Calculation
        invalid_value_pct = round((confirmed_invalid_cells / total_cells) * 100, 2) if total_cells > 0 else 0.0
        type_consistency_pct = round((consistent_columns / total_cols) * 100, 2) if total_cols > 0 else 100.0
        empty_col_pct = round((len(empty_columns) / total_cols) * 100, 2) if total_cols > 0 else 0.0

        comp_pts = round(30.0 * max(0.0, 1.0 - missing_value_pct / 100.0), 2)
        uniq_pts = round(20.0 * max(0.0, 1.0 - dup_row_pct / 100.0), 2)
        val_pts = round(25.0 * max(0.0, 1.0 - invalid_value_pct / 100.0), 2)
        type_pts = round(15.0 * (type_consistency_pct / 100.0), 2)
        struct_pts = round(10.0 * max(0.0, 1.0 - empty_col_pct / 100.0), 2)
        if dup_col_names:
            struct_pts = round(max(0.0, struct_pts - 5.0), 2)

        raw_score = comp_pts + uniq_pts + val_pts + type_pts + struct_pts
        overall_score = round(min(100.0, max(0.0, raw_score)), 1)
        if not math.isfinite(overall_score):
            overall_score = 0.0

        has_critical = any(i["severity"] == "Critical" for i in issues)
        if overall_score < 60 or (has_critical and overall_score < 75):
            severity = "Critical"
        elif overall_score < 85 or len(issues) > 0:
            severity = "Warning" if overall_score < 85 or any(i["is_confirmed_error"] for i in issues) else "Good"
        else:
            severity = "Good"

        score_breakdown = [
            {
                "criterion": "Completeness (Missing Values)",
                "weight": 30.0,
                "earned": comp_pts,
                "penalty": round(30.0 - comp_pts, 2),
                "detail": f"{missing_value_pct}% of cells are missing ({total_missing_cells} cells).",
            },
            {
                "criterion": "Uniqueness (Duplicate Rows)",
                "weight": 20.0,
                "earned": uniq_pts,
                "penalty": round(20.0 - uniq_pts, 2),
                "detail": f"{dup_row_pct}% of rows are exact duplicates ({dup_rows} rows).",
            },
            {
                "criterion": "Validity (Confirmed Invalid Values)",
                "weight": 25.0,
                "earned": val_pts,
                "penalty": round(25.0 - val_pts, 2),
                "detail": f"{invalid_value_pct}% of cells contain confirmed invalid types, dates, or placeholders ({confirmed_invalid_cells} cells).",
            },
            {
                "criterion": "Data Type Consistency",
                "weight": 15.0,
                "earned": type_pts,
                "penalty": round(15.0 - type_pts, 2),
                "detail": f"{consistent_columns} of {total_cols} columns ({type_consistency_pct}%) have consistent data types.",
            },
            {
                "criterion": "Structural Health (Empty & Duplicate Headers)",
                "weight": 10.0,
                "earned": struct_pts,
                "penalty": round(10.0 - struct_pts, 2),
                "detail": f"{len(empty_columns)} empty column(s), {len(dup_col_names)} duplicate column header(s).",
            },
        ]

        return {
            "overall_score": overall_score,
            "severity": severity,
            "metrics": {
                "missing_value_pct": missing_value_pct,
                "duplicate_row_pct": dup_row_pct,
                "invalid_value_pct": invalid_value_pct,
                "type_consistency_pct": type_consistency_pct,
                "empty_column_count": len(empty_columns),
                "constant_column_count": len(constant_columns),
                "duplicate_column_names": dup_col_names,
            },
            "score_breakdown": score_breakdown,
            "issues": issues,
        }


quality_service = QualityService()
