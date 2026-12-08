"""Automated ML Forecasting Engine (Naive, SARIMA, Prophet, XGBoost) decoupled from FastAPI."""

from __future__ import annotations

import logging
import math
import time
from dataclasses import dataclass
from typing import Callable

import numpy as np
import pandas as pd
from scipy.optimize import minimize

from app.schemas.forecast import (
    ForecastPoint,
    FrequencyType,
    HistoricalPoint,
    ModelEvaluationMetric,
    MonthlySummaryRow,
    YearlySummaryRow,
)

# Silence verbose stan/prophet logging during repeated validation runs
for _logger_name in ("prophet", "cmdstanpy"):
    logging.getLogger(_logger_name).setLevel(logging.WARNING)

PANDAS_FREQ_MAP: dict[FrequencyType, str] = {
    "daily": "D",
    "weekly": "W-MON",
    "monthly": "MS",
    "yearly": "YS",
}

SEASON_LENGTH_MAP: dict[FrequencyType, int] = {
    "daily": 7,
    "weekly": 52,
    "monthly": 12,
    "yearly": 1,
}

Z_80 = 1.28155
Z_95 = 1.95996


@dataclass
class RawForecastOutput:
    predicted: np.ndarray
    lower_80: np.ndarray
    upper_80: np.ndarray
    lower_95: np.ndarray
    upper_95: np.ndarray


@dataclass
class EngineForecastResult:
    champion_key: str
    champion_name: str
    models: list[ModelEvaluationMetric]
    historical: list[HistoricalPoint]
    forecast: list[ForecastPoint]
    monthly_summary: list[MonthlySummaryRow]
    yearly_summary: list[YearlySummaryRow]


def compute_metrics(actual: np.ndarray, predicted: np.ndarray) -> tuple[float, float, float | None, float]:
    actual_arr = np.asarray(actual, dtype=float)
    pred_arr = np.asarray(predicted, dtype=float)
    err = actual_arr - pred_arr

    mae = float(np.mean(np.abs(err)))
    rmse = float(np.sqrt(np.mean(err ** 2)))

    non_zero = np.abs(actual_arr) > 1e-8
    mape: float | None = None
    if np.any(non_zero):
        mape = float(np.mean(np.abs(err[non_zero] / actual_arr[non_zero])) * 100.0)

    denom = np.maximum(np.abs(actual_arr) + np.abs(pred_arr), 1e-8)
    smape = float(np.mean(200.0 * np.abs(err) / denom))
    return mae, rmse, mape, smape


def _clip_non_negative(
    output: RawForecastOutput,
    allow_negative: bool,
) -> RawForecastOutput:
    if allow_negative:
        return output
    return RawForecastOutput(
        predicted=np.maximum(output.predicted, 0.0),
        lower_80=np.maximum(output.lower_80, 0.0),
        upper_80=np.maximum(output.upper_80, 0.0),
        lower_95=np.maximum(output.lower_95, 0.0),
        upper_95=np.maximum(output.upper_95, 0.0),
    )


def _ensure_ordered_bounds(output: RawForecastOutput) -> RawForecastOutput:
    pred = output.predicted
    l80 = np.minimum(output.lower_80, pred)
    u80 = np.maximum(output.upper_80, pred)
    l95 = np.minimum(output.lower_95, l80)
    u95 = np.maximum(output.upper_95, u80)
    return RawForecastOutput(
        predicted=pred,
        lower_80=l80,
        upper_80=u80,
        lower_95=l95,
        upper_95=u95,
    )


def _intervals_from_sigma(pred: np.ndarray, base_sigma: float) -> RawForecastOutput:
    safe_sigma = max(float(base_sigma), float(np.maximum(np.abs(pred).mean() * 0.03, 1e-6)))
    horizons = np.sqrt(np.arange(1, len(pred) + 1, dtype=float))
    spread_80 = Z_80 * safe_sigma * horizons
    spread_95 = Z_95 * safe_sigma * horizons
    return RawForecastOutput(
        predicted=pred,
        lower_80=pred - spread_80,
        upper_80=pred + spread_80,
        lower_95=pred - spread_95,
        upper_95=pred + spread_95,
    )


# ---------------------------------------------------------------------------
# 1. Naive / Seasonal Naive & Drift Baseline
# ---------------------------------------------------------------------------

def forecast_naive(train: pd.Series, steps: int, freq: FrequencyType) -> RawForecastOutput:
    vals = train.to_numpy(dtype=float)
    n = len(vals)
    season = SEASON_LENGTH_MAP[freq]

    if season > 1 and n >= season + 2:
        # Seasonal naive blended slightly with recent trend slope
        recent_season = vals[-season:]
        preds = np.array([recent_season[i % season] for i in range(steps)], dtype=float)
        fitted_diffs = vals[season:] - vals[:-season]
        sigma = float(np.std(fitted_diffs, ddof=1)) if len(fitted_diffs) > 1 else float(np.std(vals))
    else:
        # Damped drift / last observation baseline
        diffs = np.diff(vals)
        drift = float(np.mean(diffs)) * 0.35 if len(diffs) > 0 else 0.0
        preds = np.array([vals[-1] + drift * (i + 1) for i in range(steps)], dtype=float)
        sigma = float(np.std(diffs, ddof=1)) if len(diffs) > 1 else float(np.std(vals))

    return _intervals_from_sigma(preds, sigma)


# ---------------------------------------------------------------------------
# 2. ARIMA / SARIMA (Pure NumPy/SciPy Conditional CSS + AIC Order Search)
# ---------------------------------------------------------------------------

def _difference_series(y: np.ndarray, d: int, D: int, s: int) -> np.ndarray:
    res = y.copy()
    for _ in range(d):
        res = np.diff(res)
    if D > 0 and s > 1:
        for _ in range(D):
            res = res[s:] - res[:-s]
    return res


def _invert_differences(
    history: np.ndarray,
    diff_forecast: np.ndarray,
    d: int,
    D: int,
    s: int,
) -> np.ndarray:
    buf = list(history.astype(float))
    # Work step-by-step on unified AR/differencing buffer:
    # First invert seasonal differencing if D==1, or track intermediate d=1 series
    if d == 0 and D == 0:
        return diff_forecast.copy()

    # Build intermediate series before regular differencing when both d and D exist
    if D == 1 and s > 1:
        if d == 1:
            reg_diff_hist = np.diff(history)
            reg_diff_buf = list(reg_diff_hist)
            for z_val in diff_forecast:
                reg_diff_buf.append(float(z_val + reg_diff_buf[-s]))
            future_reg_diff = reg_diff_buf[len(reg_diff_hist):]
            out_buf = list(history.astype(float))
            for rd in future_reg_diff:
                out_buf.append(float(out_buf[-1] + rd))
            return np.array(out_buf[len(history):], dtype=float)
        # d == 0, D == 1
        out_buf = list(history.astype(float))
        for z_val in diff_forecast:
            out_buf.append(float(z_val + out_buf[-s]))
        return np.array(out_buf[len(history):], dtype=float)

    # General regular differencing (d=1 or d=2, D=0)
    if d == 1:
        out_buf = list(history.astype(float))
        for z_val in diff_forecast:
            out_buf.append(float(out_buf[-1] + z_val))
        return np.array(out_buf[len(history):], dtype=float)

    # d == 2 fallback
    d1_hist = list(np.diff(history))
    for z_val in diff_forecast:
        d1_hist.append(float(d1_hist[-1] + z_val))
    out_buf = list(history.astype(float))
    for rd in d1_hist[len(history) - 1:]:
        out_buf.append(float(out_buf[-1] + rd))
    return np.array(out_buf[len(history):], dtype=float)


def _fit_sarima_order(
    y: np.ndarray,
    order: tuple[int, int, int],
    seasonal_order: tuple[int, int, int, int],
) -> tuple[float, np.ndarray, float, Callable[[int], np.ndarray]] | None:
    p, d, q = order
    P, D, Q, s = seasonal_order
    w = _difference_series(y, d=d, D=D, s=s)
    if len(w) < max(6, p + q + P * s + Q * s + 3):
        return None

    mean_w = float(np.mean(w))
    wc = w - mean_w

    max_ar_lag = max(p, P * s, (p + P * s) if (p > 0 and P > 0) else 0)
    max_ma_lag = max(q, Q * s, (q + Q * s) if (q > 0 and Q > 0) else 0)
    start_idx = max(max_ar_lag, max_ma_lag)
    if start_idx >= len(wc) - 2:
        return None

    n_params = 1 + p + q + P + Q  # intercept/mean shift + AR + MA + SAR + SMA

    def _compute_residuals(params: np.ndarray) -> np.ndarray:
        c = params[0]
        ar = params[1 : 1 + p]
        ma = params[1 + p : 1 + p + q]
        sar = params[1 + p + q : 1 + p + q + P]
        sma = params[1 + p + q + P :]

        eps = np.zeros(len(wc), dtype=float)
        for t in range(start_idx, len(wc)):
            pred_t = c
            for i in range(p):
                pred_t += ar[i] * wc[t - (i + 1)]
            for I in range(P):
                pred_t += sar[I] * wc[t - (I + 1) * s]
            for j in range(q):
                pred_t += ma[j] * eps[t - (j + 1)]
            for J in range(Q):
                pred_t += sma[J] * eps[t - (J + 1) * s]
            eps[t] = wc[t] - pred_t
        return eps[start_idx:]

    def _objective(params: np.ndarray) -> float:
        res = _compute_residuals(params)
        rss = float(np.dot(res, res))
        # Mild L2 stability penalty to keep roots bounded
        penalty = 0.05 * float(np.dot(params[1:], params[1:]))
        return rss + penalty

    init = np.zeros(n_params, dtype=float)
    bounds = [(None, None)] + [(-0.88, 0.88)] * (n_params - 1)
    opt = minimize(_objective, init, method="L-BFGS-B", bounds=bounds, options={"maxiter": 80})
    params = opt.x
    res = _compute_residuals(params)
    n_eff = max(len(res), 1)
    rss = max(float(np.dot(res, res)), 1e-12)
    sigma2 = rss / n_eff
    aic = n_eff * math.log(sigma2) + 2.0 * n_params

    c = float(params[0])
    ar = params[1 : 1 + p]
    ma = params[1 + p : 1 + p + q]
    sar = params[1 + p + q : 1 + p + q + P]
    sma = params[1 + p + q + P :]

    full_eps = np.zeros(len(wc), dtype=float)
    full_eps[start_idx:] = res

    def _forecast_fn(steps: int) -> np.ndarray:
        w_ext = list(wc)
        e_ext = list(full_eps)
        out_diff = np.zeros(steps, dtype=float)
        for step in range(steps):
            t = len(w_ext)
            val = c
            for i in range(p):
                val += ar[i] * w_ext[t - (i + 1)]
            for I in range(P):
                val += sar[I] * w_ext[t - (I + 1) * s]
            for j in range(q):
                val += ma[j] * e_ext[t - (j + 1)]
            for J in range(Q):
                val += sma[J] * e_ext[t - (J + 1) * s]
            w_ext.append(val)
            e_ext.append(0.0)
            out_diff[step] = val + mean_w
        return _invert_differences(y, out_diff, d=d, D=D, s=s)

    return aic, res, math.sqrt(sigma2), _forecast_fn


def forecast_sarima(train: pd.Series, steps: int, freq: FrequencyType) -> RawForecastOutput:
    vals = train.to_numpy(dtype=float)
    if len(vals) < 6:
        raise ValueError("SARIMA requires at least 6 historical observations.")

    # Optionally use statsmodels SARIMAX if present in environment
    try:
        from statsmodels.tsa.statespace.sarimax import SARIMAX  # type: ignore

        s = SEASON_LENGTH_MAP[freq]
        use_seasonal = s > 1 and len(vals) >= 2 * s + 2
        seasonal = (1, 1, 0, s) if use_seasonal else (0, 0, 0, 0)
        model = SARIMAX(
            vals,
            order=(1, 1, 1),
            seasonal_order=seasonal,
            enforce_stationarity=False,
            enforce_invertibility=False,
        )
        fitted = model.fit(disp=False)
        fc = fitted.get_forecast(steps=steps)
        mean_fc = np.asarray(fc.predicted_mean, dtype=float)
        ci95 = np.asarray(fc.conf_int(alpha=0.05), dtype=float)
        ci80 = np.asarray(fc.conf_int(alpha=0.20), dtype=float)
        return RawForecastOutput(
            predicted=mean_fc,
            lower_80=ci80[:, 0],
            upper_80=ci80[:, 1],
            lower_95=ci95[:, 0],
            upper_95=ci95[:, 1],
        )
    except ImportError:
        pass
    except Exception:
        # Fall back cleanly to SciPy CSS implementation
        pass

    s = SEASON_LENGTH_MAP[freq]
    candidates: list[tuple[tuple[int, int, int], tuple[int, int, int, int]]] = [
        ((1, 0, 0), (0, 0, 0, 0)),
        ((1, 1, 0), (0, 0, 0, 0)),
        ((0, 1, 1), (0, 0, 0, 0)),
        ((1, 1, 1), (0, 0, 0, 0)),
        ((2, 1, 1), (0, 0, 0, 0)),
    ]
    if s > 1 and len(vals) >= 2 * s + 4:
        candidates.extend(
            [
                ((1, 0, 0), (1, 1, 0, s)),
                ((0, 1, 1), (0, 1, 1, s)),
                ((1, 1, 1), (1, 0, 0, s)),
            ]
        )

    best_aic = float("inf")
    best_fit = None
    for order, seasonal_order in candidates:
        fit = _fit_sarima_order(vals, order, seasonal_order)
        if fit is None:
            continue
        aic, _, _, _ = fit
        if math.isfinite(aic) and aic < best_aic:
            best_aic = aic
            best_fit = fit

    if best_fit is None:
        raise ValueError("Unable to converge a valid ARIMA/SARIMA specification on this series.")

    _, _, sigma, forecast_fn = best_fit
    pred = forecast_fn(steps)
    return _intervals_from_sigma(pred, sigma)


# ---------------------------------------------------------------------------
# 3. Prophet (Meta Prophet Additive / Multiplicative Trend & Seasonality)
# ---------------------------------------------------------------------------

def forecast_prophet(train: pd.Series, steps: int, freq: FrequencyType) -> RawForecastOutput:
    if len(train) < 6:
        raise ValueError("Prophet requires at least 6 historical observations.")

    from prophet import Prophet  # type: ignore

    df_train = pd.DataFrame(
        {
            "ds": pd.to_datetime(train.index),
            "y": train.to_numpy(dtype=float),
        }
    )

    n = len(df_train)
    yearly = (
        (freq == "monthly" and n >= 18)
        or (freq == "weekly" and n >= 60)
        or (freq == "daily" and n >= 365)
    )
    weekly = freq == "daily" and n >= 14

    model = Prophet(
        yearly_seasonality=yearly,
        weekly_seasonality=weekly,
        daily_seasonality=False,
        interval_width=0.95,
        uncertainty_samples=200,
    )
    model.fit(df_train)

    pandas_freq = PANDAS_FREQ_MAP[freq]
    future = model.make_future_dataframe(periods=steps, freq=pandas_freq, include_history=False)
    fc = model.predict(future)

    pred = fc["yhat"].to_numpy(dtype=float)
    l95 = fc["yhat_lower"].to_numpy(dtype=float)
    u95 = fc["yhat_upper"].to_numpy(dtype=float)
    sigma_est = np.maximum((u95 - l95) / (2.0 * Z_95), 1e-6)
    l80 = pred - Z_80 * sigma_est
    u80 = pred + Z_80 * sigma_est

    return RawForecastOutput(
        predicted=pred,
        lower_80=l80,
        upper_80=u80,
        lower_95=l95,
        upper_95=u95,
    )


# ---------------------------------------------------------------------------
# 4. XGBoost Autoregressive ML Forecaster
# ---------------------------------------------------------------------------

def _build_xgb_features(
    history: list[float],
    dates: list[pd.Timestamp],
    idx: int,
    lags: list[int],
    freq: FrequencyType,
    start_ts: pd.Timestamp,
) -> list[float]:
    feat: list[float] = []
    for lag in lags:
        feat.append(history[idx - lag])

    recent_3 = history[max(0, idx - 3) : idx]
    recent_6 = history[max(0, idx - 6) : idx]
    feat.append(float(np.mean(recent_3)))
    feat.append(float(np.std(recent_3)) if len(recent_3) > 1 else 0.0)
    feat.append(float(np.mean(recent_6)))

    ts = dates[idx]
    elapsed_days = float((ts - start_ts).days)
    feat.append(elapsed_days)

    if freq == "daily":
        dow = ts.dayofweek / 7.0
        doy = ts.dayofyear / 365.25
        feat.extend([math.sin(2 * math.pi * dow), math.cos(2 * math.pi * dow), math.sin(2 * math.pi * doy), math.cos(2 * math.pi * doy)])
    elif freq == "weekly":
        woy = float(ts.isocalendar().week) / 52.0
        feat.extend([math.sin(2 * math.pi * woy), math.cos(2 * math.pi * woy)])
    elif freq == "monthly":
        m = (ts.month - 1) / 12.0
        feat.extend([math.sin(2 * math.pi * m), math.cos(2 * math.pi * m)])
    else:
        feat.append(float(ts.year))

    return feat


def forecast_xgboost(train: pd.Series, steps: int, freq: FrequencyType) -> RawForecastOutput:
    if len(train) < 10:
        raise ValueError("XGBoost requires at least 10 historical observations for lag features.")

    from xgboost import XGBRegressor  # type: ignore

    vals = [float(v) for v in train.to_numpy(dtype=float)]
    dates = list(pd.to_datetime(train.index))
    start_ts = dates[0]

    season = SEASON_LENGTH_MAP[freq]
    base_lags = [1, 2, 3]
    if len(vals) >= 14:
        base_lags.append(4)
    if season > 1 and len(vals) >= season + 4 and season not in base_lags:
        base_lags.append(season)
    max_lag = max(base_lags)

    X_rows = []
    y_rows = []
    for idx in range(max_lag, len(vals)):
        X_rows.append(_build_xgb_features(vals, dates, idx, base_lags, freq, start_ts))
        y_rows.append(vals[idx])

    X_arr = np.asarray(X_rows, dtype=float)
    y_arr = np.asarray(y_rows, dtype=float)
    if len(X_arr) < 5:
        raise ValueError("Not enough training samples for XGBoost after lag window.")

    model = XGBRegressor(
        n_estimators=120,
        max_depth=3,
        learning_rate=0.06,
        subsample=0.9,
        colsample_bytree=0.9,
        reg_lambda=1.5,
        random_state=42,
        verbosity=0,
    )
    model.fit(X_arr, y_arr)

    in_sample_pred = model.predict(X_arr)
    residuals = y_arr - in_sample_pred
    sigma = float(np.std(residuals, ddof=1)) if len(residuals) > 1 else float(np.std(vals))

    pandas_freq = PANDAS_FREQ_MAP[freq]
    future_dates = list(pd.date_range(dates[-1], periods=steps + 1, freq=pandas_freq)[1:])
    hist_ext = list(vals)
    dates_ext = list(dates) + future_dates
    preds = np.zeros(steps, dtype=float)

    for s_idx in range(steps):
        target_idx = len(hist_ext)
        x_step = np.asarray(
            [_build_xgb_features(hist_ext, dates_ext, target_idx, base_lags, freq, start_ts)],
            dtype=float,
        )
        y_hat = float(model.predict(x_step)[0])
        hist_ext.append(y_hat)
        preds[s_idx] = y_hat

    return _intervals_from_sigma(preds, sigma)


# ---------------------------------------------------------------------------
# Validation, Champion Selection, and Formatting
# ---------------------------------------------------------------------------

def _evaluate_model_rolling(
    series: pd.Series,
    freq: FrequencyType,
    forecaster: Callable[[pd.Series, int, FrequencyType], RawForecastOutput],
    fast_rolling: bool = True,
) -> tuple[float, float, float | None, float, int, int]:
    """Chronological holdout + rolling-origin evaluation across expanding windows."""
    n = len(series)
    if freq == "daily":
        holdout = max(3, min(n // 5, 14))
    elif freq == "weekly":
        holdout = max(2, min(n // 4, 8))
    elif freq == "monthly":
        holdout = max(2, min(n // 4, 6))
    else:
        holdout = max(1, min(n // 4, 2))

    min_train = max(4, n - holdout)
    # Chronological holdout split
    train_main = series.iloc[:min_train]
    test_main = series.iloc[min_train:]
    fc_main = forecaster(train_main, len(test_main), freq)

    actual_all = [test_main.to_numpy(dtype=float)]
    pred_all = [fc_main.predicted]
    folds = 1

    # Add up to 2 earlier rolling-origin cutoffs when sufficient history exists
    max_folds = 3 if fast_rolling else 2
    step_window = max(1, len(test_main) // 2)
    if n >= min_train + 2 and n >= 10:
        for fold_offset in range(1, max_folds):
            cutoff = min_train - fold_offset * step_window
            if cutoff < 6:
                break
            horizon = min(step_window, n - cutoff)
            if horizon < 1:
                break
            tr_f = series.iloc[:cutoff]
            te_f = series.iloc[cutoff : cutoff + horizon]
            try:
                fc_f = forecaster(tr_f, horizon, freq)
                actual_all.append(te_f.to_numpy(dtype=float))
                pred_all.append(fc_f.predicted)
                folds += 1
            except Exception:
                break

    y_true = np.concatenate(actual_all)
    y_pred = np.concatenate(pred_all)
    mae, rmse, mape, smape = compute_metrics(y_true, y_pred)
    return mae, rmse, mape, smape, int(len(test_main)), folds


def _format_period_label(ts: pd.Timestamp, freq: FrequencyType) -> str:
    if freq == "daily":
        return ts.strftime("%d %b %Y")
    if freq == "weekly":
        return f"Wk {ts.strftime('%d %b %y')}"
    if freq == "monthly":
        return ts.strftime("%b %Y")
    return ts.strftime("%Y")


def _format_period_key(ts: pd.Timestamp, freq: FrequencyType) -> str:
    if freq == "yearly":
        return ts.strftime("%Y")
    if freq == "monthly":
        return ts.strftime("%Y-%m")
    return ts.strftime("%Y-%m-%d")


def _build_monthly_yearly_tables(
    forecast_dates: pd.DatetimeIndex,
    raw: RawForecastOutput,
    freq: FrequencyType,
    aggregation: str,
) -> tuple[list[MonthlySummaryRow], list[YearlySummaryRow]]:
    df_fc = pd.DataFrame(
        {
            "ds": forecast_dates,
            "pred": raw.predicted,
            "l95": raw.lower_95,
            "u95": raw.upper_95,
            "best": raw.upper_80,
            "worst": raw.lower_80,
        }
    )

    monthly_rows: list[MonthlySummaryRow] = []
    if freq != "yearly":
        df_fc["month_key"] = df_fc["ds"].dt.strftime("%Y-%m")
        agg_fn = "sum" if aggregation == "sum" else "mean"
        grouped_m = df_fc.groupby("month_key", sort=True)[["pred", "l95", "u95", "best", "worst"]].agg(agg_fn)
        prev_val: float | None = None
        for m_key, row in grouped_m.iterrows():
            val = float(row["pred"])
            chg = None
            if prev_val is not None and abs(prev_val) > 1e-8:
                chg = round((val - prev_val) / abs(prev_val) * 100.0, 2)
            monthly_rows.append(
                MonthlySummaryRow(
                    month=str(m_key),
                    predicted=round(val, 2),
                    lower_95=round(float(row["l95"]), 2),
                    upper_95=round(float(row["u95"]), 2),
                    best_case=round(float(row["best"]), 2),
                    worst_case=round(float(row["worst"]), 2),
                    change_vs_prev_pct=chg,
                )
            )
            prev_val = val

    df_fc["year"] = df_fc["ds"].dt.year
    grouped_y = df_fc.groupby("year", sort=True).agg(
        periods_count=("pred", "count"),
        total_predicted=("pred", "sum"),
        avg_period_predicted=("pred", "mean"),
        best_case_total=("best", "sum"),
        worst_case_total=("worst", "sum"),
    )

    yearly_rows: list[YearlySummaryRow] = []
    prev_y_val: float | None = None
    for yr, row in grouped_y.iterrows():
        metric_val = float(row["total_predicted"] if aggregation == "sum" else row["avg_period_predicted"])
        yoy = None
        if prev_y_val is not None and abs(prev_y_val) > 1e-8:
            yoy = round((metric_val - prev_y_val) / abs(prev_y_val) * 100.0, 2)
        yearly_rows.append(
            YearlySummaryRow(
                year=int(yr),
                periods_count=int(row["periods_count"]),
                total_predicted=round(float(row["total_predicted"]), 2),
                avg_period_predicted=round(float(row["avg_period_predicted"]), 2),
                best_case_total=round(float(row["best_case_total"]), 2),
                worst_case_total=round(float(row["worst_case_total"]), 2),
                yoy_growth_pct=yoy,
            )
        )
        prev_y_val = metric_val

    return monthly_rows, yearly_rows


def train_and_forecast(
    series: pd.Series,
    imputed_flags: pd.Series,
    freq: FrequencyType,
    steps: int,
    aggregation: str = "sum",
    include_xgboost: bool = True,
) -> EngineForecastResult:
    """Evaluate all eligible forecasting algorithms, pick champion, refit, and forecast."""
    allow_negative = bool((series < 0).any())

    registry: list[tuple[str, str, Callable[[pd.Series, int, FrequencyType], RawForecastOutput], int, bool]] = [
        ("naive", "Seasonal Naive & Drift", forecast_naive, 3, True),
        ("sarima", "ARIMA / SARIMA", forecast_sarima, 6, True),
        ("prophet", "Prophet (Trend & Seasonality)", forecast_prophet, 6, False),
    ]
    if include_xgboost:
        registry.append(("xgboost", "XGBoost Forecaster", forecast_xgboost, 10, True))

    eval_results: list[ModelEvaluationMetric] = []
    trained_candidates: list[tuple[str, str, Callable[[pd.Series, int, FrequencyType], RawForecastOutput], float, float]] = []

    for key, display_name, fn, min_obs, fast_rolling in registry:
        t0 = time.perf_counter()
        if len(series) < min_obs:
            eval_results.append(
                ModelEvaluationMetric(
                    model_key=key,
                    model_name=display_name,
                    status="skipped",
                    reason=f"Requires at least {min_obs} periods (available: {len(series)}).",
                )
            )
            continue

        try:
            mae, rmse, mape, smape, holdout_pts, folds = _evaluate_model_rolling(
                series, freq, fn, fast_rolling=fast_rolling
            )
            elapsed_ms = int((time.perf_counter() - t0) * 1000)
            eval_results.append(
                ModelEvaluationMetric(
                    model_key=key,
                    model_name=display_name,
                    status="trained",
                    mae=round(mae, 2),
                    rmse=round(rmse, 2),
                    mape=round(mape, 2) if mape is not None else None,
                    smape=round(smape, 2),
                    holdout_points=holdout_pts,
                    rolling_folds=folds,
                    training_time_ms=elapsed_ms,
                )
            )
            trained_candidates.append((key, display_name, fn, rmse, smape))
        except Exception as exc:
            elapsed_ms = int((time.perf_counter() - t0) * 1000)
            eval_results.append(
                ModelEvaluationMetric(
                    model_key=key,
                    model_name=display_name,
                    status="failed",
                    reason=str(exc)[:180],
                    training_time_ms=elapsed_ms,
                )
            )

    if not trained_candidates:
        # Should never happen because Naive has min_obs=3, but guard explicitly
        champ_key, champ_name, champ_fn = "naive", "Seasonal Naive & Drift", forecast_naive
    else:
        # Champion minimizes RMSE, tie-broken by sMAPE
        trained_candidates.sort(key=lambda item: (item[3], item[4]))
        champ_key, champ_name, champ_fn, _, _ = trained_candidates[0]

    for item in eval_results:
        item.is_champion = item.model_key == champ_key

    # Refit champion model on complete historical series
    try:
        raw_fc = champ_fn(series, steps, freq)
    except Exception:
        # Fallback to naive only if champion refit fails unexpectedly on full history
        raw_fc = forecast_naive(series, steps, freq)
        champ_key = "naive"
        champ_name = "Seasonal Naive & Drift"
        for item in eval_results:
            item.is_champion = item.model_key == "naive"

    raw_fc = _ensure_ordered_bounds(_clip_non_negative(raw_fc, allow_negative=allow_negative))

    pandas_freq = PANDAS_FREQ_MAP[freq]
    last_ts = pd.Timestamp(series.index[-1])
    forecast_dates = pd.date_range(last_ts, periods=steps + 1, freq=pandas_freq)[1:]

    historical_points = [
        HistoricalPoint(
            period=_format_period_key(pd.Timestamp(idx), freq),
            label=_format_period_label(pd.Timestamp(idx), freq),
            actual=round(float(val), 2),
            is_imputed=bool(imputed_flags.iloc[i]),
        )
        for i, (idx, val) in enumerate(series.items())
    ]

    forecast_points = [
        ForecastPoint(
            period=_format_period_key(pd.Timestamp(forecast_dates[i]), freq),
            label=_format_period_label(pd.Timestamp(forecast_dates[i]), freq),
            predicted=round(float(raw_fc.predicted[i]), 2),
            lower_80=round(float(raw_fc.lower_80[i]), 2),
            upper_80=round(float(raw_fc.upper_80[i]), 2),
            lower_95=round(float(raw_fc.lower_95[i]), 2),
            upper_95=round(float(raw_fc.upper_95[i]), 2),
            best_case=round(float(raw_fc.upper_80[i]), 2),
            expected_case=round(float(raw_fc.predicted[i]), 2),
            worst_case=round(float(raw_fc.lower_80[i]), 2),
        )
        for i in range(steps)
    ]

    monthly_summary, yearly_summary = _build_monthly_yearly_tables(
        forecast_dates, raw_fc, freq, aggregation
    )

    return EngineForecastResult(
        champion_key=champ_key,
        champion_name=champ_name,
        models=eval_results,
        historical=historical_points,
        forecast=forecast_points,
        monthly_summary=monthly_summary,
        yearly_summary=yearly_summary,
    )
