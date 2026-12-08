"""Unit tests for the automated ML forecasting engine (Naive, SARIMA, Prophet, XGBoost)."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.services.forecast_models import (
    compute_metrics,
    forecast_naive,
    forecast_prophet,
    forecast_sarima,
    forecast_xgboost,
    train_and_forecast,
)


def _make_monthly_series(periods: int = 24) -> tuple[pd.Series, pd.Series]:
    idx = pd.date_range("2025-01-01", periods=periods, freq="MS")
    t = np.arange(periods, dtype=float)
    seasonal = 1800.0 * np.sin(2.0 * np.pi * (t % 12) / 12.0)
    vals = 15000.0 + 420.0 * t + seasonal
    series = pd.Series(vals, index=idx, dtype=float)
    flags = pd.Series([False] * periods, index=idx, dtype=bool)
    return series, flags


class TestForecastModels(unittest.TestCase):
    def test_metrics_calculation(self) -> None:
        mae, rmse, mape, smape = compute_metrics(
            np.array([100.0, 200.0]),
            np.array([110.0, 180.0]),
        )
        self.assertAlmostEqual(mae, 15.0)
        self.assertAlmostEqual(rmse, np.sqrt((100.0 + 400.0) / 2.0))
        self.assertIsNotNone(mape)
        self.assertAlmostEqual(mape or 0.0, 10.0)
        self.assertGreater(smape, 0.0)

    def test_individual_algorithms_produce_valid_intervals(self) -> None:
        series, _ = _make_monthly_series(24)
        for name, fn in [
            ("naive", forecast_naive),
            ("sarima", forecast_sarima),
            ("prophet", forecast_prophet),
            ("xgboost", forecast_xgboost),
        ]:
            out = fn(series, 6, "monthly")
            self.assertEqual(len(out.predicted), 6, msg=f"{name} length mismatch")
            self.assertTrue(np.all(np.isfinite(out.predicted)), msg=f"{name} non-finite prediction")
            self.assertTrue(np.all(out.lower_95 <= out.upper_95), msg=f"{name} invalid 95% CI")

    def test_train_and_forecast_evaluates_all_models_and_selects_champion(self) -> None:
        series, flags = _make_monthly_series(24)
        res = train_and_forecast(
            series=series,
            imputed_flags=flags,
            freq="monthly",
            steps=12,
            aggregation="sum",
            include_xgboost=True,
        )

        by_key = {m.model_key: m for m in res.models}
        self.assertEqual(set(by_key.keys()), {"naive", "sarima", "prophet", "xgboost"})
        for key in ("naive", "sarima", "prophet", "xgboost"):
            self.assertEqual(by_key[key].status, "trained", msg=f"{key} failed: {by_key[key].reason}")
            self.assertIsNotNone(by_key[key].rmse)
            self.assertGreaterEqual(by_key[key].rolling_folds, 1)

        champions = [m for m in res.models if m.is_champion]
        self.assertEqual(len(champions), 1)
        self.assertEqual(champions[0].model_key, res.champion_key)

        self.assertEqual(len(res.historical), 24)
        self.assertEqual(len(res.forecast), 12)
        self.assertEqual(len(res.monthly_summary), 12)
        self.assertGreaterEqual(len(res.yearly_summary), 1)
        for pt in res.forecast:
            self.assertGreaterEqual(pt.predicted, 0.0)
            self.assertLessEqual(pt.lower_95, pt.lower_80)
            self.assertLessEqual(pt.lower_80, pt.predicted)
            self.assertLessEqual(pt.predicted, pt.upper_80)
            self.assertLessEqual(pt.upper_80, pt.upper_95)

    def test_short_series_skips_xgboost_gracefully(self) -> None:
        series, flags = _make_monthly_series(7)
        res = train_and_forecast(
            series=series,
            imputed_flags=flags,
            freq="monthly",
            steps=3,
            aggregation="sum",
            include_xgboost=True,
        )
        by_key = {m.model_key: m for m in res.models}
        self.assertEqual(by_key["xgboost"].status, "skipped")
        self.assertEqual(by_key["naive"].status, "trained")
        self.assertEqual(len(res.forecast), 3)


if __name__ == "__main__":
    unittest.main()
