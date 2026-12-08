"""JSON persistence and cache-key management for generated forecasts."""

from __future__ import annotations

import hashlib
import json
import threading
from pathlib import Path
from typing import Any

from app.schemas.forecast import (
    ForecastAIInsights,
    ForecastHistoryItem,
    ForecastResultResponse,
    ForecastRunRequest,
)

DEFAULT_STORE_PATH = Path(__file__).resolve().parents[2] / "uploads" / "forecasts.json"
MAX_STORED_FORECASTS = 50


def build_config_hash(
    dataset_id: str,
    dataset_version: str,
    request: ForecastRunRequest,
    resolved_date_column: str,
) -> str:
    normalized_filters = sorted(
        (
            {
                "column": f.column.strip(),
                "values": sorted({str(v).strip().lower() for v in f.values if str(v).strip()}),
            }
            for f in request.filters
            if f.values
        ),
        key=lambda item: item["column"],
    )
    payload: dict[str, Any] = {
        "dataset_id": dataset_id,
        "dataset_version": dataset_version,
        "date_column": resolved_date_column,
        "target_column": request.target_column,
        "frequency": request.frequency,
        "horizon": request.horizon,
        "group_by": request.group_by or "",
        "group_value": request.group_value or "",
        "filters": normalized_filters,
        "aggregation": request.aggregation,
        "missing_strategy": request.missing_strategy,
        "include_xgboost": bool(request.include_xgboost),
    }
    raw = json.dumps(payload, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]


class ForecastStore:
    def __init__(self, store_path: Path = DEFAULT_STORE_PATH) -> None:
        self.store_path = store_path
        self._lock = threading.Lock()

    def _read_all(self) -> list[dict[str, Any]]:
        if not self.store_path.exists():
            return []
        try:
            data = json.loads(self.store_path.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("forecasts"), list):
                return data["forecasts"]
        except Exception:
            return []
        return []

    def _write_all(self, entries: list[dict[str, Any]]) -> None:
        self.store_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {"forecasts": entries[:MAX_STORED_FORECASTS]}
        tmp_path = self.store_path.with_suffix(".tmp")
        tmp_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        tmp_path.replace(self.store_path)

    def find_cached(
        self,
        dataset_id: str,
        dataset_version: str,
        config_hash: str,
    ) -> ForecastResultResponse | None:
        with self._lock:
            for item in self._read_all():
                if (
                    item.get("config_hash") == config_hash
                    and item.get("dataset_id") == dataset_id
                    and item.get("dataset_version") == dataset_version
                ):
                    result = ForecastResultResponse.model_validate(item["result"])
                    result.cached = True
                    return result
        return None

    def save(self, result: ForecastResultResponse, config_hash: str) -> ForecastResultResponse:
        with self._lock:
            entries = [
                e
                for e in self._read_all()
                if e.get("forecast_id") != result.forecast_id
                and e.get("config_hash") != config_hash
            ]
            entries.insert(
                0,
                {
                    "forecast_id": result.forecast_id,
                    "dataset_id": result.dataset_id,
                    "dataset_version": result.dataset_version,
                    "config_hash": config_hash,
                    "created_at": result.created_at,
                    "result": result.model_dump(mode="json"),
                },
            )
            self._write_all(entries)
        return result

    def get_by_id(self, forecast_id: str) -> ForecastResultResponse | None:
        with self._lock:
            for item in self._read_all():
                if item.get("forecast_id") == forecast_id:
                    return ForecastResultResponse.model_validate(item["result"])
        return None

    def update_insights(
        self, forecast_id: str, insights: ForecastAIInsights
    ) -> ForecastResultResponse | None:
        with self._lock:
            entries = self._read_all()
            updated: ForecastResultResponse | None = None
            for item in entries:
                if item.get("forecast_id") == forecast_id:
                    item["result"]["ai_insights"] = insights.model_dump(mode="json")
                    updated = ForecastResultResponse.model_validate(item["result"])
                    break
            if updated is not None:
                self._write_all(entries)
            return updated

    def list_history(self, dataset_id: str | None = None) -> list[ForecastHistoryItem]:
        with self._lock:
            entries = self._read_all()
        items: list[ForecastHistoryItem] = []
        for entry in entries:
            if dataset_id and entry.get("dataset_id") != dataset_id:
                continue
            res = ForecastResultResponse.model_validate(entry["result"])
            items.append(
                ForecastHistoryItem(
                    forecast_id=res.forecast_id,
                    dataset_id=res.dataset_id,
                    dataset_name=res.dataset_name,
                    dataset_version=res.dataset_version,
                    created_at=res.created_at,
                    target_column=res.config.target_column,
                    frequency=res.config.frequency,
                    horizon=res.config.horizon,
                    filters=res.config.filters,
                    group_by=res.config.group_by,
                    group_value=res.config.group_value,
                    best_model_name=res.kpis.best_model_name,
                    projected_total=res.kpis.projected_total,
                    projected_growth_pct=res.kpis.projected_growth_pct,
                    best_model_smape=res.kpis.best_model_smape,
                )
            )
        return items

    def delete_by_id(self, forecast_id: str) -> bool:
        with self._lock:
            entries = self._read_all()
            remaining = [e for e in entries if e.get("forecast_id") != forecast_id]
            if len(remaining) == len(entries):
                return False
            self._write_all(remaining)
            return True


forecast_store = ForecastStore()
