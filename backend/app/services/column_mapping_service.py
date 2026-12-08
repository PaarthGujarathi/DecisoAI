import re
import pandas as pd


SUPPORTED_ROLES = [
    "Date",
    "Revenue",
    "Cost",
    "Profit",
    "Quantity",
    "Product",
    "Category",
    "Region",
    "Customer",
    "Company",
    "Employee",
    "Salary",
    "Inventory",
    "Marketing Spend",
    "Rating",
    "Unknown",
]


class ColumnMappingService:
    """Intelligently infers semantic business roles for dataset columns."""

    ROLE_KEYWORDS: dict[str, list[tuple[str, float]]] = {
        "Date": [
            ("date", 0.96),
            ("order_date", 0.98),
            ("transaction_date", 0.98),
            ("sale_date", 0.98),
            ("created_at", 0.92),
            ("timestamp", 0.92),
            ("month", 0.90),
            ("period", 0.85),
            ("year", 0.82),
        ],
        "Revenue": [
            ("revenue_inr", 0.99),
            ("revenue", 0.97),
            ("total_revenue", 0.98),
            ("sales_inr", 0.96),
            ("sales_amount", 0.95),
            ("gross_sales", 0.95),
            ("turnover", 0.90),
            ("sales", 0.88),
            ("income", 0.85),
            ("price", 0.82),
            ("unit_price", 0.82),
        ],
        "Cost": [
            ("cost_inr", 0.99),
            ("total_cost", 0.98),
            ("unit_cost", 0.95),
            ("cost", 0.95),
            ("cogs", 0.94),
            ("expense", 0.92),
            ("expenses", 0.92),
            ("operating_cost", 0.95),
        ],
        "Profit": [
            ("profit_inr", 0.99),
            ("net_profit", 0.98),
            ("gross_profit", 0.97),
            ("profit", 0.96),
            ("margin", 0.86),
            ("ebitda", 0.92),
        ],
        "Quantity": [
            ("units_sold", 0.99),
            ("quantity", 0.97),
            ("qty", 0.96),
            ("units", 0.92),
            ("volume", 0.88),
            ("order_qty", 0.96),
        ],
        "Product": [
            ("product_name", 0.98),
            ("product", 0.96),
            ("item_name", 0.95),
            ("item", 0.88),
            ("sku", 0.90),
            ("service", 0.84),
        ],
        "Category": [
            ("product_category", 0.99),
            ("category", 0.96),
            ("sub_category", 0.94),
            ("product_type", 0.93),
            ("department", 0.88),
            ("segment", 0.86),
        ],
        "Region": [
            ("region", 0.98),
            ("territory", 0.94),
            ("state", 0.90),
            ("country", 0.92),
            ("city", 0.90),
            ("location", 0.88),
            ("area", 0.85),
            ("zone", 0.88),
            ("market", 0.82),
        ],
        "Customer": [
            ("customer_name", 0.98),
            ("customer_id", 0.96),
            ("customer", 0.95),
            ("client_name", 0.95),
            ("client", 0.92),
            ("buyer", 0.90),
            ("account_name", 0.88),
        ],
        "Company": [
            ("company_name", 0.98),
            ("company", 0.97),
            ("brand", 0.90),
            ("vendor", 0.90),
            ("supplier", 0.88),
            ("merchant", 0.88),
            ("organization", 0.88),
        ],
        "Employee": [
            ("employee_name", 0.98),
            ("employee_id", 0.96),
            ("employee", 0.96),
            ("staff", 0.92),
            ("emp_name", 0.94),
            ("worker", 0.88),
            ("rep", 0.84),
            ("salesperson", 0.92),
        ],
        "Salary": [
            ("salary", 0.98),
            ("base_salary", 0.98),
            ("annual_salary", 0.98),
            ("wages", 0.94),
            ("compensation", 0.94),
            ("payroll", 0.92),
            ("ctc", 0.92),
        ],
        "Inventory": [
            ("inventory", 0.98),
            ("stock_level", 0.97),
            ("stock", 0.93),
            ("on_hand", 0.92),
            ("warehouse_qty", 0.95),
            ("stock_qty", 0.95),
        ],
        "Marketing Spend": [
            ("marketing_spend", 0.99),
            ("ad_spend", 0.97),
            ("marketing_budget", 0.97),
            ("marketing_cost", 0.96),
            ("campaign_spend", 0.95),
            ("promotion_cost", 0.94),
            ("advertising", 0.90),
        ],
        "Rating": [
            ("customer_rating", 0.99),
            ("rating", 0.95),
            ("avg_rating", 0.96),
            ("review_score", 0.94),
            ("satisfaction", 0.90),
            ("nps", 0.88),
        ],
    }

    NUMERIC_ROLES = {
        "Revenue",
        "Cost",
        "Profit",
        "Quantity",
        "Salary",
        "Inventory",
        "Marketing Spend",
        "Rating",
    }

    TEXT_ROLES = {
        "Product",
        "Category",
        "Region",
        "Customer",
        "Company",
        "Employee",
    }

    def _normalize(self, name: str) -> str:
        cleaned = re.sub(r"[^a-z0-9]+", "_", str(name).strip().lower()).strip("_")
        return cleaned

    def _looks_like_date(self, series: pd.Series) -> float:
        non_null = series.dropna()
        if non_null.empty:
            return 0.0
        sample = non_null.astype(str).head(100)
        # Avoid classifying pure integers like 10, 20, 5000 as dates
        if pd.api.types.is_numeric_dtype(series):
            return 0.0
        has_date_sep = sample.str.contains(r"[-/]", regex=True).mean()
        if has_date_sep < 0.4:
            return 0.0
        parsed = pd.to_datetime(sample, errors="coerce", format="mixed")
        return float(parsed.notna().mean())

    def _looks_numeric(self, series: pd.Series) -> bool:
        if pd.api.types.is_bool_dtype(series):
            return False
        if pd.api.types.is_numeric_dtype(series):
            return True
        non_null = series.dropna()
        if non_null.empty:
            return False
        sample = non_null.astype(str).head(100).str.replace(r"[₹$,\s]", "", regex=True)
        parsed = pd.to_numeric(sample, errors="coerce")
        return float(parsed.notna().mean()) >= 0.7

    def infer_mappings(
        self,
        df: pd.DataFrame,
        manual_overrides: dict[str, str] | None = None,
    ) -> list[dict]:
        """Return detailed column role detection and manual override entries."""
        overrides = manual_overrides or {}
        results: list[dict] = []

        for col in df.columns:
            col_name = str(col)
            norm = self._normalize(col_name)
            series = df[col]
            is_num = self._looks_numeric(series)
            date_ratio = self._looks_like_date(series)

            best_role = "Unknown"
            best_conf = 0.0
            reason = "No confident semantic pattern matched."

            # 1. Exact and token-based keyword matching
            for role, patterns in self.ROLE_KEYWORDS.items():
                for kw, base_conf in patterns:
                    matched = False
                    score = 0.0
                    if norm == kw:
                        matched = True
                        score = base_conf
                    elif kw in norm.split("_") or (len(kw) >= 4 and kw in norm):
                        matched = True
                        score = base_conf * 0.88

                    if not matched:
                        continue

                    # Type compatibility adjustment
                    if role in self.NUMERIC_ROLES and not is_num:
                        score *= 0.55
                    elif role in self.TEXT_ROLES and is_num:
                        # Allow IDs like customer_id/employee_id to remain plausible
                        if not norm.endswith("_id"):
                            score *= 0.6
                    elif role == "Date" and date_ratio > 0.7:
                        score = max(score, 0.95)

                    if score > best_conf:
                        best_conf = score
                        best_role = role
                        reason = f"Matched '{kw}' naming pattern"

            # 2. Value-based Date fallback if name didn't match strongly
            if best_conf < 0.75 and date_ratio >= 0.8:
                best_role = "Date"
                best_conf = round(0.75 + 0.2 * date_ratio, 2)
                reason = f"Values parse as dates ({int(date_ratio * 100)}% valid)"

            # Require minimum confidence threshold to avoid unsupported assumptions
            if best_conf < 0.65:
                detected_role = "Unknown"
                confidence = round(best_conf, 2)
                reason = "Low confidence; marked as Unknown"
            else:
                detected_role = best_role
                confidence = round(min(best_conf, 0.99), 2)

            manual_role = overrides.get(col_name)
            is_manual = manual_role is not None and manual_role in SUPPORTED_ROLES
            selected_role = manual_role if is_manual else detected_role

            results.append({
                "column": col_name,
                "detected_role": detected_role,
                "selected_role": selected_role,
                "confidence": confidence,
                "reason": reason,
                "is_manual": is_manual,
            })

        return results

    def build_role_dict(self, mapping_entries: list[dict]) -> dict[str, str]:
        """Convert detailed mapping entries into {column_name: selected_role}."""
        return {entry["column"]: entry["selected_role"] for entry in mapping_entries}


column_mapping_service = ColumnMappingService()
