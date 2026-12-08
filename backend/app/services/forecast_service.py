"""Orchestration service for ML forecasting, caching, Gemini AI insights, and CSV/PDF export."""

from __future__ import annotations

import csv
import io
import json
import re
import uuid
from datetime import datetime, timezone
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.prompts.forecast_prompt import build_forecast_insights_prompt
from app.schemas.forecast import (
    ForecastAIInsights,
    ForecastKPIs,
    ForecastResultResponse,
    ForecastRunRequest,
)
from app.services.forecast_data_service import (
    prepare_time_series,
    resolve_forecast_identity,
)
from app.services.forecast_models import train_and_forecast
from app.services.forecast_store import build_config_hash, forecast_store
from app.services.llm_service import LLMService


class ForecastNotFoundError(KeyError):
    """Raised when a persisted forecast run cannot be located."""


def _extract_json_block(text: str) -> dict[str, Any]:
    cleaned = text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, flags=re.DOTALL)
    if fence:
        cleaned = fence.group(1)
    else:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end != -1 and end > start:
            cleaned = cleaned[start : end + 1]
    parsed = json.loads(cleaned)
    if not isinstance(parsed, dict):
        raise ValueError("LLM insights response must be a JSON object.")
    return parsed


def _build_fallback_insights(result: ForecastResultResponse) -> ForecastAIInsights:
    kpis = result.kpis
    target = result.config.target_column
    direction = "upward" if kpis.projected_growth_pct > 1.5 else ("downward" if kpis.projected_growth_pct < -1.5 else "stable")

    peak_month = (
        max(result.monthly_summary, key=lambda m: m.predicted)
        if result.monthly_summary
        else None
    )
    low_month = (
        min(result.monthly_summary, key=lambda m: m.predicted)
        if result.monthly_summary
        else None
    )

    seasonal_text = (
        f"Peak projected {target} occurs in {peak_month.month} ({peak_month.predicted:,.2f}), "
        f"while the softest period appears in {low_month.month} ({low_month.predicted:,.2f})."
        if peak_month and low_month
        else f"Yearly breakdown covers {len(result.yearly_summary)} calendar year(s) at {result.config.frequency} resolution."
    )

    opportunities = [
        f"Capitalize on the {kpis.best_case_total:,.2f} upside scenario ({result.config.horizon} best-case) by aligning inventory and capacity ahead of peak periods."
    ]
    if result.segment_breakdown:
        top_seg = result.segment_breakdown[0]
        opportunities.append(
            f"Top segment '{top_seg.segment}' drives {top_seg.share_pct:.1f}% of filtered {target} ({top_seg.total_value:,.2f}); prioritize retention and upsell programs there."
        )
    else:
        opportunities.append(
            f"Expected period average rises to {kpis.projected_avg:,.2f} versus historical average {kpis.historical_avg:,.2f}."
        )

    risks = [
        f"Downside sensitivity (80% lower bound) implies {kpis.worst_case_total:,.2f} total {target} across the {result.config.horizon} horizon."
    ]
    if result.data_quality.missing_periods > 0:
        risks.append(
            f"History included {result.data_quality.missing_periods} missing {result.config.frequency} period(s) handled via {result.data_quality.missing_strategy_used}."
        )
    elif kpis.best_model_smape is not None:
        risks.append(
            f"Validation sMAPE for champion model {kpis.best_model_name} is {kpis.best_model_smape:.2f}%; review confidence bands before locking fixed commitments."
        )

    recommendations = [
        f"Use {kpis.best_model_name} expected values ({kpis.projected_total:,.2f} cumulative) as baseline budget while planning contingency liquidity at the worst-case floor ({kpis.worst_case_total:,.2f}).",
        f"Monitor upcoming {result.config.frequency} actuals against the 80% confidence corridor and retrain whenever new periods are uploaded.",
    ]
    if peak_month:
        recommendations.append(
            f"Pre-stage operational capacity and campaigns ahead of {peak_month.month} ({peak_month.predicted:,.2f} projected)."
        )

    smape_str = f"{kpis.best_model_smape:.2f}% sMAPE" if kpis.best_model_smape is not None else "rolling validation"
    return ForecastAIInsights(
        executive_summary=(
            f"For {result.config.target_column} ({result.config.frequency}, {result.config.horizon} horizon), "
            f"{kpis.best_model_name} projects {kpis.projected_total:,.2f} cumulative ({kpis.projected_growth_pct:+.2f}% "
            f"period-average vs. historical {kpis.historical_avg:,.2f})."
        ),
        trend_analysis=(
            f"The series shows a {direction} trajectory from the last observed period "
            f"({kpis.last_actual_period}: {kpis.last_actual_value:,.2f}) toward an end-of-horizon level of {kpis.projected_end_value:,.2f}."
        ),
        seasonal_patterns=seasonal_text,
        opportunities=opportunities,
        risks=risks,
        recommendations=recommendations,
        confidence_note=(
            f"Champion selection evaluated {len([m for m in result.models if m.status == 'trained'])} trained model(s) "
            f"over {result.data_quality.observed_periods} observed periods ({smape_str})."
        ),
        generated_by="analytical_fallback",
    )


def generate_forecast_insights(result: ForecastResultResponse) -> ForecastAIInsights:
    prompt = build_forecast_insights_prompt(result)
    try:
        raw = LLMService().generate(prompt)
        parsed = _extract_json_block(raw)
        return ForecastAIInsights(
            executive_summary=str(parsed.get("executive_summary", "")).strip()
            or _build_fallback_insights(result).executive_summary,
            trend_analysis=str(parsed.get("trend_analysis", "")).strip()
            or _build_fallback_insights(result).trend_analysis,
            seasonal_patterns=str(parsed.get("seasonal_patterns", "")).strip()
            or _build_fallback_insights(result).seasonal_patterns,
            opportunities=[str(x).strip() for x in parsed.get("opportunities", []) if str(x).strip()][:5],
            risks=[str(x).strip() for x in parsed.get("risks", []) if str(x).strip()][:5],
            recommendations=[str(x).strip() for x in parsed.get("recommendations", []) if str(x).strip()][:5],
            confidence_note=str(parsed.get("confidence_note", "")).strip()
            or _build_fallback_insights(result).confidence_note,
            generated_by="gemini",
        )
    except Exception:
        return _build_fallback_insights(result)


def run_forecast_sync(request: ForecastRunRequest) -> ForecastResultResponse:
    """Execute or retrieve cached ML forecast synchronously (run in worker thread)."""
    dataset_id, dataset_version, resolved_date_col = resolve_forecast_identity(request)
    cache_req = request.model_copy(
        update={"date_column": resolved_date_col or request.date_column}
    )
    config_hash = build_config_hash(
        dataset_id=dataset_id,
        dataset_version=dataset_version,
        request=cache_req,
        resolved_date_column=resolved_date_col,
    )

    if not cache_req.force_retrain:
        cached = forecast_store.find_cached(
            dataset_id=dataset_id,
            dataset_version=dataset_version,
            config_hash=config_hash,
        )
        if cached is not None:
            if cache_req.include_ai_insights and cached.ai_insights is None:
                insights = generate_forecast_insights(cached)
                updated = forecast_store.update_insights(cached.forecast_id, insights)
                if updated is not None:
                    updated.cached = True
                    return updated
            return cached

    prepared = prepare_time_series(cache_req)
    engine_out = train_and_forecast(
        series=prepared.series,
        imputed_flags=prepared.imputed_flags,
        freq=prepared.frequency,
        steps=prepared.steps_ahead,
        aggregation=prepared.quality.aggregation_used,
        include_xgboost=cache_req.include_xgboost,
    )

    hist_vals = [p.actual for p in engine_out.historical]
    fc_vals = [p.predicted for p in engine_out.forecast]
    best_vals = [p.best_case for p in engine_out.forecast]
    worst_vals = [p.worst_case for p in engine_out.forecast]

    hist_total = float(sum(hist_vals))
    hist_avg = float(hist_total / max(len(hist_vals), 1))
    proj_total = float(sum(fc_vals))
    proj_avg = float(proj_total / max(len(fc_vals), 1))
    growth_pct = (
        round(((proj_avg - hist_avg) / abs(hist_avg)) * 100.0, 2)
        if abs(hist_avg) > 1e-8
        else 0.0
    )

    champ_metric = next((m for m in engine_out.models if m.is_champion), None)
    kpis = ForecastKPIs(
        historical_total=round(hist_total, 2),
        historical_avg=round(hist_avg, 2),
        last_actual_value=engine_out.historical[-1].actual,
        last_actual_period=engine_out.historical[-1].label,
        projected_total=round(proj_total, 2),
        projected_avg=round(proj_avg, 2),
        projected_end_value=engine_out.forecast[-1].predicted,
        projected_growth_pct=growth_pct,
        best_case_total=round(float(sum(best_vals)), 2),
        worst_case_total=round(float(sum(worst_vals)), 2),
        best_model_name=engine_out.champion_name,
        best_model_rmse=champ_metric.rmse if champ_metric else None,
        best_model_smape=champ_metric.smape if champ_metric else None,
    )

    stored_req = cache_req.model_copy(update={"dataset_id": prepared.dataset_id})
    result = ForecastResultResponse(
        forecast_id=str(uuid.uuid4()),
        dataset_id=prepared.dataset_id,
        dataset_name=prepared.dataset_name,
        dataset_version=prepared.dataset_version,
        created_at=datetime.now(timezone.utc).isoformat(),
        cached=False,
        config=stored_req,
        steps_ahead=prepared.steps_ahead,
        data_quality=prepared.quality,
        kpis=kpis,
        historical=engine_out.historical,
        forecast=engine_out.forecast,
        models=engine_out.models,
        monthly_summary=engine_out.monthly_summary,
        yearly_summary=engine_out.yearly_summary,
        segment_breakdown=prepared.segment_breakdown,
        ai_insights=None,
    )

    if cache_req.include_ai_insights:
        result.ai_insights = generate_forecast_insights(result)

    forecast_store.save(result, config_hash)
    return result


def refresh_forecast_insights_sync(forecast_id: str) -> ForecastResultResponse:
    existing = forecast_store.get_by_id(forecast_id)
    if existing is None:
        raise ForecastNotFoundError(f"Forecast '{forecast_id}' was not found.")
    insights = generate_forecast_insights(existing)
    updated = forecast_store.update_insights(forecast_id, insights)
    if updated is None:
        raise ForecastNotFoundError(f"Forecast '{forecast_id}' was not found.")
    return updated


def export_forecast_csv(forecast_id: str) -> tuple[str, str]:
    res = forecast_store.get_by_id(forecast_id)
    if res is None:
        raise ForecastNotFoundError(f"Forecast '{forecast_id}' was not found.")

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "record_type",
            "period",
            "label",
            "actual",
            "predicted",
            "lower_80",
            "upper_80",
            "lower_95",
            "upper_95",
            "worst_case",
            "best_case",
            "is_imputed",
            "target_column",
            "frequency",
            "champion_model",
        ]
    )
    for h in res.historical:
        writer.writerow(
            [
                "historical",
                h.period,
                h.label,
                h.actual,
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                h.is_imputed,
                res.config.target_column,
                res.config.frequency,
                res.kpis.best_model_name,
            ]
        )
    for f in res.forecast:
        writer.writerow(
            [
                "forecast",
                f.period,
                f.label,
                "",
                f.predicted,
                f.lower_80,
                f.upper_80,
                f.lower_95,
                f.upper_95,
                f.worst_case,
                f.best_case,
                False,
                res.config.target_column,
                res.config.frequency,
                res.kpis.best_model_name,
            ]
        )
    safe_target = re.sub(r"[^a-zA-Z0-9_-]+", "_", res.config.target_column).strip("_") or "metric"
    filename = f"decisioai_forecast_{safe_target}_{res.config.horizon}.csv"
    return filename, buf.getvalue()


def export_forecast_pdf(forecast_id: str) -> tuple[str, bytes]:
    res = forecast_store.get_by_id(forecast_id)
    if res is None:
        raise ForecastNotFoundError(f"Forecast '{forecast_id}' was not found.")

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=letter, title="DecisioAI Forecast Report")
    styles = getSampleStyleSheet()
    story: list[Any] = []

    filter_str = (
        ", ".join(f"{f.column}={','.join(f.values)}" for f in res.config.filters if f.values)
        or "All Dataset Records"
    )
    story.append(Paragraph("DecisioAI — ML Forecast Report", styles["Title"]))
    story.append(
        Paragraph(
            f"<b>Dataset:</b> {res.dataset_name} &nbsp;|&nbsp; "
            f"<b>Target:</b> {res.config.target_column} &nbsp;|&nbsp; "
            f"<b>Frequency:</b> {res.config.frequency.title()} &nbsp;|&nbsp; "
            f"<b>Horizon:</b> {res.config.horizon.upper()}<br/>"
            f"<b>Scope Filters:</b> {filter_str}<br/>"
            f"<b>Champion Model:</b> {res.kpis.best_model_name} &nbsp;|&nbsp; "
            f"<b>Generated:</b> {res.created_at[:19].replace('T', ' ')} UTC",
            styles["Normal"],
        )
    )
    story.append(Spacer(1, 12))

    story.append(Paragraph("Executive KPIs", styles["Heading2"]))
    kpi_rows = [
        ["Metric", "Value", "Metric", "Value"],
        [
            "Projected Total",
            f"{res.kpis.projected_total:,.2f}",
            "Growth vs Hist Avg",
            f"{res.kpis.projected_growth_pct:+.2f}%",
        ],
        [
            "Projected Period Avg",
            f"{res.kpis.projected_avg:,.2f}",
            "Historical Period Avg",
            f"{res.kpis.historical_avg:,.2f}",
        ],
        [
            "Best-Case Scenario",
            f"{res.kpis.best_case_total:,.2f}",
            "Worst-Case Scenario",
            f"{res.kpis.worst_case_total:,.2f}",
        ],
    ]
    kpi_table = Table(kpi_rows, colWidths=[130, 120, 130, 120])
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#172A3A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#DCE3E3")),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(kpi_table)
    story.append(Spacer(1, 14))

    story.append(Paragraph("Model Validation Comparison", styles["Heading2"]))
    model_rows = [["Model", "Status", "MAE", "RMSE", "sMAPE %", "Champion"]]
    for m in res.models:
        model_rows.append(
            [
                m.model_name,
                m.status.title(),
                f"{m.mae:,.2f}" if m.mae is not None else "-",
                f"{m.rmse:,.2f}" if m.rmse is not None else "-",
                f"{m.smape:.2f}%" if m.smape is not None else "-",
                "YES" if m.is_champion else "",
            ]
        )
    model_table = Table(model_rows, colWidths=[175, 65, 65, 65, 65, 65])
    model_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#315CFF")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#DCE3E3")),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(model_table)
    story.append(Spacer(1, 14))

    if res.ai_insights:
        story.append(Paragraph("AI Forecast Intelligence", styles["Heading2"]))
        story.append(Paragraph(f"<b>Summary:</b> {res.ai_insights.executive_summary}", styles["Normal"]))
        story.append(Spacer(1, 4))
        story.append(Paragraph(f"<b>Trend:</b> {res.ai_insights.trend_analysis}", styles["Normal"]))
        story.append(Spacer(1, 4))
        for rec in res.ai_insights.recommendations:
            story.append(Paragraph(f"• {rec}", styles["Normal"]))
        story.append(Spacer(1, 12))

    story.append(Paragraph("Forecast Schedule (Next 24 Periods Max)", styles["Heading2"]))
    fc_rows = [["Period", "Predicted", "Worst (L80)", "Best (U80)", "95% Range"]]
    for f in res.forecast[:24]:
        fc_rows.append(
            [
                f.label,
                f"{f.predicted:,.2f}",
                f"{f.worst_case:,.2f}",
                f"{f.best_case:,.2f}",
                f"{f.lower_95:,.0f} - {f.upper_95:,.0f}",
            ]
        )
    fc_table = Table(fc_rows, colWidths=[95, 95, 95, 95, 120])
    fc_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#172A3A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#DCE3E3")),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("PADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(fc_table)

    doc.build(story)
    safe_target = re.sub(r"[^a-zA-Z0-9_-]+", "_", res.config.target_column).strip("_") or "metric"
    filename = f"decisioai_forecast_{safe_target}_{res.config.horizon}.pdf"
    return filename, buf.getvalue()
