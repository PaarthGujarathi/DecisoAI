"""Prompt builder for Gemini AI Forecast Intelligence strictly grounded in ML outputs."""

from __future__ import annotations

import json
from typing import Any

from app.schemas.forecast import ForecastResultResponse


def build_forecast_insights_prompt(result: ForecastResultResponse) -> str:
    trained_models = [
        {
            "model": m.model_name,
            "is_champion": m.is_champion,
            "mae": m.mae,
            "rmse": m.rmse,
            "mape": m.mape,
            "smape": m.smape,
            "rolling_folds": m.rolling_folds,
        }
        for m in result.models
        if m.status == "trained"
    ]

    monthly_sample = [
        {
            "month": m.month,
            "predicted": m.predicted,
            "best_case": m.best_case,
            "worst_case": m.worst_case,
            "change_vs_prev_pct": m.change_vs_prev_pct,
        }
        for m in result.monthly_summary[:24]
    ]

    payload: dict[str, Any] = {
        "dataset_name": result.dataset_name,
        "target_column": result.config.target_column,
        "frequency": result.config.frequency,
        "horizon": result.config.horizon,
        "filters": [f.model_dump() for f in result.config.filters if f.values],
        "group_by": result.config.group_by,
        "group_value": result.config.group_value,
        "data_quality": result.data_quality.model_dump(),
        "kpis": result.kpis.model_dump(),
        "trained_models": trained_models,
        "monthly_summary_head": monthly_sample,
        "yearly_summary": [y.model_dump() for y in result.yearly_summary],
        "segment_breakdown": [s.model_dump() for s in result.segment_breakdown[:6]],
        "forecast_first_and_last": (
            [result.forecast[0].model_dump(), result.forecast[-1].model_dump()]
            if result.forecast
            else []
        ),
    }

    return f"""
You are a senior business decision intelligence analyst reviewing verified machine-learning forecast results for DecisioAI.

STRICT GROUNDING RULES:
1. Only cite metrics, dates, model names, segments, and values explicitly present in the JSON payload below.
2. NEVER invent numbers, growth rates, or forecast dates not found in the payload.
3. Return ONLY valid JSON matching the exact schema below with no markdown code fences or extra text.

ML FORECAST PAYLOAD:
{json.dumps(payload, indent=2)}

Return JSON with this exact structure:
{{
  "executive_summary": "2-3 sentence summary citing exact projected totals, growth %, horizon, and champion model.",
  "trend_analysis": "Concise analysis of historical baseline vs projected trajectory and inflection periods.",
  "seasonal_patterns": "Observations on monthly/yearly highs, lows, or seasonality visible in the forecast summary.",
  "opportunities": [
    "Actionable opportunity grounded in the forecast trajectory or top segments",
    "Second grounded opportunity"
  ],
  "risks": [
    "Risk grounded in worst-case scenario, missing periods, horizon length, or model error (sMAPE/RMSE)",
    "Second grounded risk"
  ],
  "recommendations": [
    "Specific operational or financial recommendation tied to the target metric",
    "Second specific recommendation",
    "Third recommendation"
  ],
  "confidence_note": "1-2 sentence explanation of forecast reliability referencing champion validation sMAPE/RMSE and data depth."
}}
""".strip()
