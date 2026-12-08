"""Unit tests for forecast configuration, multi-filtering, and time-series preparation."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.schemas.forecast import ForecastFilter, ForecastRunRequest
from app.services.forecast_data_service import (
    InsufficientDataError,
    get_filter_options,
    get_forecast_config,
    prepare_time_series,
)


def _sample_profile(df: pd.DataFrame, dataset_id: str = "ds-test") -> dict:
    return {
        "dataset_id": dataset_id,
        "filename": "sales_test.csv",
        "updated_at": "2026-01-01T00:00:00Z",
        "numeric_columns": ["revenue", "profit", "quantity", "discount_pct"],
        "categorical_columns": ["product", "region", "channel"],
        "column_mappings": [
            {"column": "order_date", "detected_role": "date", "selected_role": "date"},
            {"column": "revenue", "detected_role": "revenue", "selected_role": "revenue"},
            {"column": "profit", "detected_role": "profit", "selected_role": "profit"},
            {"column": "quantity", "detected_role": "quantity", "selected_role": "quantity"},
            {"column": "product", "detected_role": "product", "selected_role": "product"},
            {"column": "region", "detected_role": "region", "selected_role": "region"},
        ],
    }


def _make_sample_df() -> pd.DataFrame:
    dates = pd.date_range("2025-01-01", periods=18, freq="MS")
    rows = []
    for idx, dt in enumerate(dates):
        for prod, base_rev in [("Laptop", 10000.0), ("Phone", 6000.0)]:
            for reg, mult in [("West", 1.2), ("East", 0.9)]:
                # Leave month index 5 missing for Laptop+West to test missing-period handling
                if prod == "Laptop" and reg == "West" and idx == 5:
                    continue
                rows.append(
                    {
                        "order_date": dt.strftime("%Y-%m-%d"),
                        "product": prod,
                        "region": reg,
                        "channel": "Online" if idx % 2 == 0 else "Retail",
                        "revenue": base_rev * mult + idx * 350.0,
                        "profit": (base_rev * mult + idx * 350.0) * 0.22,
                        "quantity": 10 + idx,
                        "discount_pct": 5.0 + (idx % 3),
                    }
                )
    return pd.DataFrame(rows)


class TestForecastDataService(unittest.TestCase):
    def test_detects_columns_and_frequencies(self) -> None:
        df = _make_sample_df()
        profile = _sample_profile(df)
        with patch(
            "app.services.forecast_data_service.dataset_service.get_active_dataset",
            return_value=(df, profile),
        ):
            cfg = get_forecast_config()

        self.assertEqual(cfg.dataset_id, "ds-test")
        self.assertEqual(cfg.date_columns[0].column, "order_date")
        self.assertEqual(cfg.target_columns[0].column, "revenue")
        target_map = {t.column: t for t in cfg.target_columns}
        self.assertEqual(target_map["revenue"].default_aggregation, "sum")
        self.assertEqual(target_map["discount_pct"].default_aggregation, "mean")

        freq_map = {f.value: f for f in cfg.frequencies}
        self.assertTrue(freq_map["monthly"].eligible)
        self.assertEqual(freq_map["monthly"].available_periods, 18)
        self.assertFalse(freq_map["yearly"].eligible)

    def test_cascading_filter_options(self) -> None:
        df = _make_sample_df()
        profile = _sample_profile(df)
        with patch(
            "app.services.forecast_data_service.dataset_service.get_active_dataset",
            return_value=(df, profile),
        ):
            res = get_filter_options(
                dimension="region",
                filters=[ForecastFilter(column="product", values=["Laptop"])],
            )
        counts = {item.value: item.count for item in res.values}
        self.assertEqual(counts["East"], 18)
        self.assertEqual(counts["West"], 17)

    def test_multi_filter_aggregation_and_missing_period_handling(self) -> None:
        df = _make_sample_df()
        profile = _sample_profile(df)
        req = ForecastRunRequest(
            target_column="revenue",
            frequency="monthly",
            horizon="6m",
            filters=[
                ForecastFilter(column="product", values=["Laptop"]),
                ForecastFilter(column="region", values=["West"]),
            ],
        )
        with patch(
            "app.services.forecast_data_service.dataset_service.get_active_dataset",
            return_value=(df, profile),
        ):
            prepared = prepare_time_series(req)

        self.assertEqual(prepared.steps_ahead, 6)
        self.assertEqual(prepared.quality.observed_periods, 17)
        self.assertEqual(prepared.quality.total_periods, 18)
        self.assertEqual(prepared.quality.missing_periods, 1)
        self.assertEqual(prepared.quality.missing_strategy_used, "zero")
        self.assertEqual(float(prepared.series.iloc[5]), 0.0)
        self.assertTrue(bool(prepared.imputed_flags.iloc[5]))

    def test_rate_metric_uses_mean_and_interpolation(self) -> None:
        df = _make_sample_df()
        profile = _sample_profile(df)
        req = ForecastRunRequest(
            target_column="discount_pct",
            frequency="monthly",
            horizon="3m",
            filters=[
                ForecastFilter(column="product", values=["Laptop"]),
                ForecastFilter(column="region", values=["West"]),
            ],
        )
        with patch(
            "app.services.forecast_data_service.dataset_service.get_active_dataset",
            return_value=(df, profile),
        ):
            prepared = prepare_time_series(req)

        self.assertEqual(prepared.quality.aggregation_used, "mean")
        self.assertEqual(prepared.quality.missing_strategy_used, "interpolate")
        self.assertGreater(float(prepared.series.iloc[5]), 0.0)

    def test_rejects_empty_and_insufficient_series(self) -> None:
        df = _make_sample_df()
        profile = _sample_profile(df)
        with patch(
            "app.services.forecast_data_service.dataset_service.get_active_dataset",
            return_value=(df, profile),
        ):
            with self.assertRaises(InsufficientDataError):
                prepare_time_series(
                    ForecastRunRequest(
                        target_column="revenue",
                        frequency="monthly",
                        horizon="6m",
                        filters=[ForecastFilter(column="product", values=["NonExistent"])],
                    )
                )

            with self.assertRaises(InsufficientDataError):
                prepare_time_series(
                    ForecastRunRequest(
                        target_column="revenue",
                        frequency="yearly",
                        horizon="2y",
                    )
                )

    def test_active_repo_dataset_smoke(self) -> None:
        # Verifies real active dataset in backend/uploads works end-to-end if present
        from app.services.dataset_service import dataset_service

        if not dataset_service.get_active_dataset():
            self.skipTest("No active dataset in workspace.")
        cfg = get_forecast_config()
        self.assertGreaterEqual(len(cfg.date_columns), 1)
        self.assertGreaterEqual(len(cfg.target_columns), 1)
        self.assertGreaterEqual(len(cfg.dimension_columns), 1)

        prepared = prepare_time_series(
            ForecastRunRequest(
                target_column=cfg.defaults["target_column"],
                frequency="monthly",
                horizon="1y",
                filters=[ForecastFilter(column="region", values=["West"])]
                if any(d.column == "region" for d in cfg.dimension_columns)
                else [],
            )
        )
        self.assertGreaterEqual(prepared.quality.observed_periods, 6)
        self.assertEqual(prepared.steps_ahead, 12)


if __name__ == "__main__":
    unittest.main()
