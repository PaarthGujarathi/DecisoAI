"""API integration tests for /forecast/* endpoints, persistence, cache invalidation, Gemini insights, and exports."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app
from app.services.forecast_store import ForecastStore


def _build_api_df() -> pd.DataFrame:
    dates = pd.date_range("2025-01-01", periods=20, freq="MS")
    rows = []
    for idx, dt in enumerate(dates):
        for prod, rev in [("Laptop", 12000.0), ("Tablet", 7500.0)]:
            for reg, mult in [("West", 1.15), ("East", 0.95)]:
                rows.append(
                    {
                        "order_date": dt.strftime("%Y-%m-%d"),
                        "product": prod,
                        "region": reg,
                        "revenue": float(rev * mult + idx * 450.0 + 900.0 * np.sin(idx)),
                        "profit": float((rev * mult + idx * 450.0) * 0.25),
                    }
                )
    return pd.DataFrame(rows)


def _profile_with_version(version: str = "v1") -> dict:
    return {
        "dataset_id": "ds-api-test",
        "filename": "enterprise_sales.csv",
        "updated_at": version,
        "numeric_columns": ["revenue", "profit"],
        "categorical_columns": ["product", "region"],
        "column_mappings": [
            {"column": "order_date", "detected_role": "date", "selected_role": "date"},
            {"column": "revenue", "detected_role": "revenue", "selected_role": "revenue"},
            {"column": "profit", "detected_role": "profit", "selected_role": "profit"},
            {"column": "product", "detected_role": "product", "selected_role": "product"},
            {"column": "region", "detected_role": "region", "selected_role": "region"},
        ],
    }


class TestForecastAPI(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.store_path = Path(self.tmp_dir.name) / "forecasts.json"
        self.test_store = ForecastStore(store_path=self.store_path)
        self.df = _build_api_df()
        self.version_box = {"version": "2026-01-01T00:00:00Z"}
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.tmp_dir.cleanup()

    def _active_dataset(self):
        return self.df, _profile_with_version(self.version_box["version"])

    def test_end_to_end_forecast_lifecycle_cache_gemini_and_exports(self) -> None:
        fake_gemini_json = json.dumps(
            {
                "executive_summary": "Revenue is projected to sustain steady growth over the 6-month horizon.",
                "trend_analysis": "Linear upward trend continues beyond last historical period.",
                "seasonal_patterns": "Cyclical peaks recur every quarter.",
                "opportunities": ["Scale West Laptop inventory"],
                "risks": ["Monitor downside 80% corridor"],
                "recommendations": ["Allocate budget dynamically based on champion RMSE"],
                "confidence_note": "High historical stability supports 6m outlook.",
            }
        )

        with (
            patch(
                "app.services.forecast_data_service.dataset_service.get_active_dataset",
                side_effect=self._active_dataset,
            ),
            patch("app.services.forecast_store.forecast_store", self.test_store),
            patch("app.services.forecast_service.forecast_store", self.test_store),
            patch("app.api.forecast.forecast_store", self.test_store),
            patch(
                "app.services.forecast_service.LLMService.generate",
                return_value=fake_gemini_json,
            ),
        ):
            # 1. Config endpoint
            cfg_res = self.client.get("/forecast/config")
            self.assertEqual(cfg_res.status_code, 200)
            cfg = cfg_res.json()
            self.assertEqual(cfg["dataset_id"], "ds-api-test")
            self.assertEqual(cfg["defaults"]["target_column"], "revenue")

            # 2. Filter values endpoint
            flt_res = self.client.post(
                "/forecast/filter-values",
                json={
                    "dimension": "region",
                    "filters": [{"column": "product", "values": ["Laptop"]}],
                },
            )
            self.assertEqual(flt_res.status_code, 200)
            self.assertEqual(flt_res.json()["matching_rows"], 40)

            # 3. Run forecast (fresh run)
            run_payload = {
                "target_column": "revenue",
                "frequency": "monthly",
                "horizon": "6m",
                "filters": [
                    {"column": "product", "values": ["Laptop"]},
                    {"column": "region", "values": ["West"]},
                ],
                "include_xgboost": True,
                "include_ai_insights": True,
            }
            run1 = self.client.post("/forecast/run", json=run_payload)
            self.assertEqual(run1.status_code, 200, msg=run1.text)
            body1 = run1.json()
            self.assertFalse(body1["cached"])
            self.assertEqual(len(body1["forecast"]), 6)
            self.assertEqual(body1["ai_insights"]["generated_by"], "gemini")
            forecast_id = body1["forecast_id"]

            # 4. Same config + same version -> cache hit
            run2 = self.client.post("/forecast/run", json=run_payload)
            self.assertEqual(run2.status_code, 200)
            body2 = run2.json()
            self.assertTrue(body2["cached"])
            self.assertEqual(body2["forecast_id"], forecast_id)

            # 5. Changing dataset version -> invalidates stale cache!
            self.version_box["version"] = "2026-02-01T00:00:00Z"
            run3 = self.client.post("/forecast/run", json=run_payload)
            self.assertEqual(run3.status_code, 200)
            body3 = run3.json()
            self.assertFalse(body3["cached"])
            self.assertNotEqual(body3["forecast_id"], forecast_id)

            # 6. Insufficient / empty filter returns HTTP 422 cleanly
            bad_res = self.client.post(
                "/forecast/run",
                json={
                    "target_column": "revenue",
                    "frequency": "monthly",
                    "horizon": "6m",
                    "filters": [{"column": "product", "values": ["Desktop"]}],
                },
            )
            self.assertEqual(bad_res.status_code, 422)
            self.assertIn("No rows match", bad_res.json()["detail"]["message"])

            # 7. History, detail, insights refresh, CSV/PDF exports, delete
            hist_res = self.client.get("/forecast/history?dataset_id=ds-api-test")
            self.assertEqual(hist_res.status_code, 200)
            self.assertEqual(len(hist_res.json()), 2)

            detail_res = self.client.get(f"/forecast/{body3['forecast_id']}")
            self.assertEqual(detail_res.status_code, 200)

            ins_res = self.client.post(f"/forecast/{body3['forecast_id']}/insights")
            self.assertEqual(ins_res.status_code, 200)
            self.assertEqual(ins_res.json()["ai_insights"]["generated_by"], "gemini")

            csv_res = self.client.get(f"/forecast/{body3['forecast_id']}/export?format=csv")
            self.assertEqual(csv_res.status_code, 200)
            self.assertIn("record_type,period,label", csv_res.text)

            pdf_res = self.client.get(f"/forecast/{body3['forecast_id']}/export?format=pdf")
            self.assertEqual(pdf_res.status_code, 200)
            self.assertTrue(pdf_res.content.startswith(b"%PDF"))

            del_res = self.client.delete(f"/forecast/{forecast_id}")
            self.assertEqual(del_res.status_code, 200)
            self.assertEqual(self.client.get(f"/forecast/{forecast_id}").status_code, 404)


if __name__ == "__main__":
    unittest.main()
