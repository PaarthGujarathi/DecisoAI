"""Dataset loading, dynamic multi-filtering, and time-series preparation for forecasting."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any
import warnings

import numpy as np
import pandas as pd

from app.schemas.forecast import (
    FilterValueItem,
    FilterValuesResponse,
    ForecastConfigResponse,
    ForecastDateColumnOption,
    ForecastDimensionOption,
    ForecastFilter,
    ForecastRunRequest,
    ForecastTargetOption,
    FrequencyOption,
    FrequencyType,
    HorizonOption,
    HorizonType,
    SegmentShareItem,
    TimeSeriesDataQuality,
)
from app.services.dataset_service import DatasetNotFoundError, dataset_service

FREQUENCY_LABELS: dict[FrequencyType, str] = {
    "daily": "Daily",
    "weekly": "Weekly",
    "monthly": "Monthly",
    "yearly": "Yearly",
}

PANDAS_FREQ_MAP: dict[FrequencyType, str] = {
    "daily": "D",
    "weekly": "W-MON",
    "monthly": "MS",
    "yearly": "YS",
}

MIN_PERIODS_BY_FREQ: dict[FrequencyType, int] = {
    "daily": 14,
    "weekly": 8,
    "monthly": 6,
    "yearly": 4,
}

HORIZON_OPTIONS: list[HorizonOption] = [
    HorizonOption(value="3m", label="3 Months", months=3),
    HorizonOption(value="6m", label="6 Months", months=6),
    HorizonOption(value="1y", label="1 Year", months=12),
    HorizonOption(value="2y", label="2 Years", months=24),
    HorizonOption(value="3y", label="3 Years", months=36),
    HorizonOption(value="5y", label="5 Years", months=60),
]

HORIZON_MONTHS_MAP: dict[HorizonType, int] = {opt.value: opt.months for opt in HORIZON_OPTIONS}

RATE_LIKE_TOKENS = (
    "pct",
    "percent",
    "rate",
    "ratio",
    "rating",
    "margin",
    "price",
    "discount",
    "days",
    "duration",
    "score",
    "avg",
    "mean",
)

ADDITIVE_PRIORITY_ROLES = {"revenue": 0, "profit": 1, "quantity": 2, "cost": 3}
TARGET_PRIORITY_TOKENS = (
    ("revenue", 0),
    ("sales", 1),
    ("profit", 2),
    ("quantity", 3),
    ("cost", 4),
)

IGNORED_TARGET_TOKENS = ("is_returned", "returned", "zip", "postal")
PREFERRED_DIMENSIONS = (
    "product_category",
    "product_name",
    "product",
    "category",
    "region",
    "customer_segment",
    "sales_channel",
    "channel",
    "company",
    "city",
    "country",
    "segment",
)


class InsufficientDataError(ValueError):
    """Raised when filtered time-series history cannot support reliable forecasting."""

    def __init__(self, message: str, details: dict[str, Any] | None = None):
        super().__init__(message)
        self.message = message
        self.details = details or {}


@dataclass
class PreparedTimeSeries:
    dataset_id: str
    dataset_name: str
    dataset_version: str
    series: pd.Series
    imputed_flags: pd.Series
    frequency: FrequencyType
    steps_ahead: int
    quality: TimeSeriesDataQuality
    segment_breakdown: list[SegmentShareItem]


def _humanize_column(name: str) -> str:
    return name.replace("_", " ").strip().title()


def _clean_numeric_series(series: pd.Series) -> pd.Series:
    if pd.api.types.is_numeric_dtype(series):
        return pd.to_numeric(series, errors="coerce")
    cleaned = series.astype(str).str.replace(r"[₹$,\s]", "", regex=True)
    return pd.to_numeric(cleaned, errors="coerce")


def _parse_dates(series: pd.Series) -> pd.Series:
    if pd.api.types.is_datetime64_any_dtype(series):
        return pd.to_datetime(series, errors="coerce")
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", UserWarning)
        parsed = pd.to_datetime(series, errors="coerce", format="mixed")
        if parsed.notna().sum() == 0 and series.dropna().shape[0] > 0:
            parsed = pd.to_datetime(series, errors="coerce", dayfirst=True)
    return parsed


def _role_map_from_profile(profile: dict[str, Any]) -> dict[str, str]:
    role_map: dict[str, str] = {}
    for entry in profile.get("column_mappings", []):
        col = entry.get("column")
        role = entry.get("selected_role") or entry.get("detected_role")
        if col and role:
            role_map[col] = role
    return role_map


def _load_dataset_and_profile(dataset_id: str | None = None) -> tuple[pd.DataFrame, dict[str, Any]]:
    if dataset_id:
        try:
            profile = dataset_service.get_dataset_detail(dataset_id)
            df = dataset_service._load_df(dataset_id)
            return df, profile
        except DatasetNotFoundError as exc:
            raise InsufficientDataError(
                f"Dataset '{dataset_id}' was not found.",
                {"dataset_id": dataset_id},
            ) from exc

    active = dataset_service.get_active_dataset()
    if not active:
        raise InsufficientDataError(
            "No active dataset is loaded. Upload or select a dataset first.",
            {"reason": "no_active_dataset"},
        )
    return active


def _detect_date_columns(df: pd.DataFrame, role_map: dict[str, str]) -> list[ForecastDateColumnOption]:
    options: list[ForecastDateColumnOption] = []
    seen: set[str] = set()
    date_candidates: list[str] = []

    for col in df.columns:
        role = role_map.get(col)
        low = col.lower()
        if role == "date" or any(tok in low for tok in ("date", "time", "month", "year", "period", "day")):
            date_candidates.append(col)
            seen.add(col)

    for col in df.columns:
        if col in seen or pd.api.types.is_numeric_dtype(df[col]):
            continue
        date_candidates.append(col)

    for col in date_candidates:
        series = df[col]
        if pd.api.types.is_numeric_dtype(series) and role_map.get(col) != "date":
            continue
        parsed = _parse_dates(series)
        valid_count = int(parsed.notna().sum())
        non_null = int(series.notna().sum())
        if non_null == 0 or valid_count / max(non_null, 1) < 0.6:
            continue
        valid_dates = parsed.dropna()
        period_counts: dict[str, int] = {}
        period_codes = {"daily": "D", "weekly": "W-MON", "monthly": "M", "yearly": "Y"}
        for freq_key, period_code in period_codes.items():
            period_counts[freq_key] = int(valid_dates.dt.to_period(period_code).nunique())
        options.append(
            ForecastDateColumnOption(
                column=col,
                label=_humanize_column(col),
                role=role_map.get(col),
                min_date=valid_dates.min().strftime("%Y-%m-%d"),
                max_date=valid_dates.max().strftime("%Y-%m-%d"),
                valid_count=valid_count,
                period_counts=period_counts,
            )
        )

    options.sort(key=lambda item: (0 if item.role == "date" else 1, -item.valid_count))
    return options


def _default_aggregation_for_column(col: str, role: str | None) -> str:
    low = col.lower()
    if any(tok in low for tok in RATE_LIKE_TOKENS):
        return "mean"
    if role in {"revenue", "profit", "quantity", "cost"}:
        return "sum"
    return "sum"


def _detect_target_columns(df: pd.DataFrame, profile: dict[str, Any], role_map: dict[str, str]) -> list[ForecastTargetOption]:
    numeric_cols = set(profile.get("numeric_columns", []))
    for col in df.columns:
        if pd.api.types.is_numeric_dtype(df[col]) and not pd.api.types.is_bool_dtype(df[col]):
            numeric_cols.add(col)

    options: list[tuple[int, ForecastTargetOption]] = []
    for col in df.columns:
        if col not in numeric_cols:
            continue
        low = col.lower()
        role = role_map.get(col)
        if role in {"id", "date", "category", "region", "product", "customer"}:
            continue
        if low.endswith("_id") or low == "id":
            continue
        cleaned = _clean_numeric_series(df[col])
        non_null_count = int(cleaned.notna().sum())
        if non_null_count == 0 or cleaned.nunique(dropna=True) <= 1:
            continue

        priority = 99
        recommended = False
        if role in ADDITIVE_PRIORITY_ROLES:
            priority = ADDITIVE_PRIORITY_ROLES[role]
            recommended = True
        else:
            for token, tok_prio in TARGET_PRIORITY_TOKENS:
                if token in low:
                    priority = tok_prio
                    recommended = True
                    break

        if any(tok in low for tok in IGNORED_TARGET_TOKENS):
            priority += 20
            recommended = False

        options.append(
            (
                priority,
                ForecastTargetOption(
                    column=col,
                    label=_humanize_column(col),
                    role=role,
                    recommended=recommended,
                    default_aggregation=_default_aggregation_for_column(col, role),  # type: ignore[arg-type]
                    non_null_count=non_null_count,
                ),
            )
        )

    options.sort(key=lambda item: (item[0], item[1].column))
    return [opt for _, opt in options]


def _detect_dimension_columns(
    df: pd.DataFrame,
    date_cols: set[str],
    role_map: dict[str, str],
) -> list[ForecastDimensionOption]:
    row_count = max(len(df), 1)
    candidates: list[tuple[int, ForecastDimensionOption]] = []

    for col in df.columns:
        if col in date_cols:
            continue
        role = role_map.get(col)
        low = col.lower()
        if role == "id" or low == "id" or low.endswith("_id"):
            continue

        series = df[col]
        is_text_like = (
            pd.api.types.is_object_dtype(series)
            or pd.api.types.is_string_dtype(series)
            or isinstance(series.dtype, pd.CategoricalDtype)
            or pd.api.types.is_bool_dtype(series)
        )
        if not is_text_like and role not in {"category", "region", "product", "customer"}:
            continue

        non_null = series.dropna().astype(str).str.strip()
        non_null = non_null[non_null != ""]
        unique_count = int(non_null.nunique())
        if unique_count < 2:
            continue
        # Exclude extreme high-cardinality free-text/identifiers unless mapped explicitly
        if unique_count > 100 and unique_count / row_count > 0.35 and role not in {"product", "category", "region"}:
            continue

        top_values = non_null.value_counts().head(25).index.tolist()
        priority = 50
        for idx, pref in enumerate(PREFERRED_DIMENSIONS):
            if pref in low:
                priority = idx
                break
        if role in {"product", "category", "region", "customer"}:
            priority = min(priority, 10)

        candidates.append(
            (
                priority,
                ForecastDimensionOption(
                    column=col,
                    label=_humanize_column(col),
                    role=role,
                    unique_count=unique_count,
                    sample_values=top_values,
                ),
            )
        )

    candidates.sort(key=lambda item: (item[0], item[1].unique_count))
    return [opt for _, opt in candidates]


def _build_frequency_options(primary_date: ForecastDateColumnOption | None) -> list[FrequencyOption]:
    period_counts = primary_date.period_counts if primary_date else {}
    options: list[FrequencyOption] = []
    for freq in ("daily", "weekly", "monthly", "yearly"):
        freq_key: FrequencyType = freq  # type: ignore[assignment]
        min_req = MIN_PERIODS_BY_FREQ[freq_key]
        avail = int(period_counts.get(freq_key, 0))
        eligible = avail >= min_req
        reason = None if eligible else f"Requires at least {min_req} {freq_key} periods (found {avail})."
        options.append(
            FrequencyOption(
                value=freq_key,
                label=FREQUENCY_LABELS[freq_key],
                available_periods=avail,
                min_required_periods=min_req,
                eligible=eligible,
                reason=reason,
            )
        )
    return options


def get_forecast_config(dataset_id: str | None = None) -> ForecastConfigResponse:
    df, profile = _load_dataset_and_profile(dataset_id)
    role_map = _role_map_from_profile(profile)

    date_columns = _detect_date_columns(df, role_map)
    date_col_names = {item.column for item in date_columns}
    target_columns = _detect_target_columns(df, profile, role_map)
    dimension_columns = _detect_dimension_columns(df, date_col_names, role_map)

    primary_date = date_columns[0] if date_columns else None
    frequencies = _build_frequency_options(primary_date)

    default_freq: FrequencyType = "monthly"
    eligible_freqs = [f.value for f in frequencies if f.eligible]
    if "monthly" in eligible_freqs:
        default_freq = "monthly"
    elif eligible_freqs:
        default_freq = eligible_freqs[0]

    default_target = target_columns[0].column if target_columns else ""
    return ForecastConfigResponse(
        dataset_id=profile["dataset_id"],
        filename=profile["filename"],
        dataset_version=profile.get("updated_at") or profile.get("upload_date") or "",
        row_count=int(len(df)),
        date_columns=date_columns,
        target_columns=target_columns,
        dimension_columns=dimension_columns,
        frequencies=frequencies,
        horizons=HORIZON_OPTIONS,
        defaults={
            "date_column": primary_date.column if primary_date else None,
            "target_column": default_target,
            "frequency": default_freq,
            "horizon": "1y",
        },
    )


def _apply_filters(df: pd.DataFrame, filters: list[ForecastFilter]) -> pd.DataFrame:
    if not filters:
        return df

    filtered = df
    for flt in filters:
        values = [str(v).strip() for v in flt.values if str(v).strip() != ""]
        if not values:
            continue
        if flt.column not in filtered.columns:
            raise InsufficientDataError(
                f"Filter column '{flt.column}' does not exist in the active dataset.",
                {"column": flt.column},
            )
        col_str = filtered[flt.column].astype(str).str.strip()
        lowered_targets = {v.lower() for v in values}
        mask = col_str.str.lower().isin(lowered_targets)
        filtered = filtered[mask]
    return filtered


def get_filter_options(
    dimension: str,
    filters: list[ForecastFilter] | None = None,
    dataset_id: str | None = None,
) -> FilterValuesResponse:
    df, _ = _load_dataset_and_profile(dataset_id)
    if dimension not in df.columns:
        raise InsufficientDataError(
            f"Dimension '{dimension}' does not exist in the active dataset.",
            {"dimension": dimension},
        )

    other_filters = [f for f in (filters or []) if f.column != dimension]
    filtered = _apply_filters(df, other_filters)

    series = filtered[dimension].dropna().astype(str).str.strip()
    series = series[series != ""]
    counts = series.value_counts().head(200)
    return FilterValuesResponse(
        dimension=dimension,
        matching_rows=int(len(filtered)),
        values=[FilterValueItem(value=str(val), count=int(cnt)) for val, cnt in counts.items()],
    )


def horizon_to_steps(horizon: HorizonType, frequency: FrequencyType) -> int:
    months = HORIZON_MONTHS_MAP[horizon]
    if frequency == "monthly":
        return months
    if frequency == "yearly":
        return max(1, round(months / 12))
    if frequency == "weekly":
        return max(1, round(months * 52 / 12))
    return max(1, round(months * 30.4375))


def resolve_forecast_identity(request: ForecastRunRequest) -> tuple[str, str, str]:
    """Resolve active/selected dataset ID, version token, and date column for cache keying."""
    df, profile = _load_dataset_and_profile(request.dataset_id)
    role_map = _role_map_from_profile(profile)
    dataset_id = str(profile["dataset_id"])
    dataset_version = str(profile.get("updated_at") or profile.get("upload_date") or "")

    date_col = request.date_column
    if not date_col:
        detected = _detect_date_columns(df, role_map)
        date_col = detected[0].column if detected else ""
    return dataset_id, dataset_version, date_col


def prepare_time_series(request: ForecastRunRequest) -> PreparedTimeSeries:
    df, profile = _load_dataset_and_profile(request.dataset_id)
    role_map = _role_map_from_profile(profile)
    dataset_id = profile["dataset_id"]
    dataset_name = profile["filename"]
    dataset_version = profile.get("updated_at") or profile.get("upload_date") or ""
    total_rows = int(len(df))

    date_col = request.date_column
    if not date_col:
        detected_dates = _detect_date_columns(df, role_map)
        if not detected_dates:
            raise InsufficientDataError(
                "No valid date/time column was detected in this dataset. Upload a dataset containing a date column to build forecasts.",
                {"dataset_id": dataset_id},
            )
        date_col = detected_dates[0].column
    elif date_col not in df.columns:
        raise InsufficientDataError(f"Selected date column '{date_col}' was not found.")

    if request.target_column not in df.columns:
        raise InsufficientDataError(f"Selected target column '{request.target_column}' was not found.")

    effective_filters = list(request.filters)
    if request.group_by and request.group_value:
        if request.group_by not in df.columns:
            raise InsufficientDataError(f"Grouping column '{request.group_by}' was not found.")
        effective_filters.append(ForecastFilter(column=request.group_by, values=[request.group_value]))

    filtered = _apply_filters(df, effective_filters)
    filtered_rows = int(len(filtered))
    if filtered_rows == 0:
        filter_desc = ", ".join(
            f"{f.column} in [{', '.join(f.values)}]" for f in effective_filters if f.values
        )
        raise InsufficientDataError(
            f"No rows match the selected filters ({filter_desc or 'current selection'}). Adjust or clear one or more filters.",
            {"filtered_rows": 0, "filters": [f.model_dump() for f in effective_filters]},
        )

    parsed_dates = _parse_dates(filtered[date_col])
    target_vals = _clean_numeric_series(filtered[request.target_column])
    work = pd.DataFrame({"ds": parsed_dates, "y": target_vals}).dropna(subset=["ds", "y"])
    valid_dated_rows = int(len(work))
    if valid_dated_rows == 0:
        raise InsufficientDataError(
            f"Filtered rows contain no valid paired '{date_col}' and '{request.target_column}' values.",
            {"filtered_rows": filtered_rows, "valid_dated_rows": 0},
        )

    agg_used = (
        request.aggregation
        if request.aggregation in ("sum", "mean")
        else _default_aggregation_for_column(request.target_column, role_map.get(request.target_column))
    )

    segment_breakdown: list[SegmentShareItem] = []
    if request.group_by and request.group_by in filtered.columns:
        seg_df = pd.DataFrame(
            {
                "segment": filtered[request.group_by].fillna("Unknown").astype(str).str.strip(),
                "y": target_vals,
            }
        ).dropna(subset=["y"])
        if not seg_df.empty:
            grouped_seg = (
                seg_df.groupby("segment")["y"]
                .agg(["count", "sum" if agg_used == "sum" else "mean"])
                .reset_index()
            )
            val_col = "sum" if agg_used == "sum" else "mean"
            grouped_seg = grouped_seg.sort_values(val_col, ascending=False).head(10)
            total_seg = float(grouped_seg[val_col].abs().sum()) or 1.0
            segment_breakdown = [
                SegmentShareItem(
                    segment=str(row["segment"]),
                    rows=int(row["count"]),
                    total_value=round(float(row[val_col]), 2),
                    share_pct=round(float(row[val_col]) / total_seg * 100.0, 2),
                )
                for _, row in grouped_seg.iterrows()
            ]

    pandas_freq = PANDAS_FREQ_MAP[request.frequency]
    work = work.sort_values("ds").set_index("ds")
    resampled = work["y"].resample(pandas_freq).sum(min_count=1) if agg_used == "sum" else work["y"].resample(pandas_freq).mean()

    observed_mask = resampled.notna()
    observed_periods = int(observed_mask.sum())
    total_periods = int(len(resampled))
    missing_mask = ~observed_mask
    missing_periods = int(missing_mask.sum())
    missing_sample_dates = [idx.strftime("%Y-%m-%d") for idx in resampled.index[missing_mask][:15]]

    min_req = MIN_PERIODS_BY_FREQ[request.frequency]
    if observed_periods < min_req:
        raise InsufficientDataError(
            (
                f"Insufficient historical observations for {request.frequency} forecasting: "
                f"found {observed_periods} non-empty {request.frequency} period(s), "
                f"but at least {min_req} are required to train and validate models reliably."
            ),
            {
                "observed_periods": observed_periods,
                "required_periods": min_req,
                "frequency": request.frequency,
                "filtered_rows": filtered_rows,
            },
        )

    if request.missing_strategy in ("zero", "interpolate"):
        strategy_used = request.missing_strategy
    else:
        strategy_used = "zero" if agg_used == "sum" else "interpolate"

    if missing_periods > 0:
        if strategy_used == "zero":
            filled = resampled.fillna(0.0)
        else:
            filled = resampled.interpolate(method="linear").bfill().ffill()
    else:
        filled = resampled.astype(float)

    if float(filled.std(ddof=0)) == 0.0:
        raise InsufficientDataError(
            f"The selected series for '{request.target_column}' has zero variance across all {observed_periods} periods, so meaningful forecasting cannot be performed.",
            {"observed_periods": observed_periods, "variance": 0.0},
        )

    warnings: list[str] = []
    missing_ratio = float(missing_periods / max(total_periods, 1))
    if missing_periods > 0:
        warnings.append(
            f"{missing_periods} missing {request.frequency} period(s) ({missing_ratio * 100:.1f}%) "
            f"were handled via {'zero-fill' if strategy_used == 'zero' else 'linear interpolation'}."
        )

    steps_ahead = horizon_to_steps(request.horizon, request.frequency)
    if steps_ahead > observed_periods * 2:
        warnings.append(
            f"Forecast horizon ({steps_ahead} steps) exceeds 2x historical depth ({observed_periods} periods); "
            "long-range uncertainty intervals will widen."
        )
    if observed_periods < min_req + 4:
        warnings.append(
            f"Short historical window ({observed_periods} periods) limits seasonal pattern learning."
        )

    quality = TimeSeriesDataQuality(
        total_dataset_rows=total_rows,
        filtered_rows=filtered_rows,
        valid_dated_rows=valid_dated_rows,
        date_min=filled.index.min().strftime("%Y-%m-%d"),
        date_max=filled.index.max().strftime("%Y-%m-%d"),
        observed_periods=observed_periods,
        total_periods=total_periods,
        missing_periods=missing_periods,
        missing_ratio=round(missing_ratio, 4),
        missing_sample_dates=missing_sample_dates,
        aggregation_used=agg_used,  # type: ignore[arg-type]
        missing_strategy_used=strategy_used,  # type: ignore[arg-type]
        warnings=warnings,
    )

    return PreparedTimeSeries(
        dataset_id=dataset_id,
        dataset_name=dataset_name,
        dataset_version=dataset_version,
        series=filled.astype(float),
        imputed_flags=missing_mask,
        frequency=request.frequency,
        steps_ahead=steps_ahead,
        quality=quality,
        segment_breakdown=segment_breakdown,
    )
