import math
import pandas as pd


class AnalyticsService:

    EXPECTED_BUSINESS_COLUMNS = [
        "revenue_inr",
        "cost_inr",
        "units_sold",
        "customer_rating",
        "company",
        "region",
        "product_category",
        "date",
    ]

    def calculate_metrics(self, df: pd.DataFrame) -> dict:

        # Revenue = Price × Quantity
        revenue = df["Price"] * df["Quantity"]

        # Cost = Cost × Quantity
        cost = df["Cost"] * df["Quantity"]

        # Profit = Revenue - Cost
        profit = revenue - cost

        total_revenue = revenue.sum()
        total_cost = cost.sum()
        total_profit = profit.sum()

        # Profit margin
        profit_margin = (
            (total_profit / total_revenue) * 100
            if total_revenue > 0
            else 0
        )

        # Product performance
        product_profit = (
            df.assign(Profit=profit)
            .groupby("Product")["Profit"]
            .sum()
            .sort_values(ascending=False)
        )

        top_product = (
            product_profit.index[0]
            if not product_profit.empty
            else None
        )

        # Regional performance
        region_revenue = (
            df.assign(Revenue=revenue)
            .groupby("Region")["Revenue"]
            .sum()
            .sort_values(ascending=False)
        )

        top_region = (
            region_revenue.index[0]
            if not region_revenue.empty
            else None
        )

        return {
            "total_revenue": round(float(total_revenue), 2),
            "total_cost": round(float(total_cost), 2),
            "total_profit": round(float(total_profit), 2),
            "profit_margin": round(float(profit_margin), 2),
            "top_product": top_product,
            "top_region": top_region,
        }

    def _safe_float(self, val: object, decimals: int = 2) -> float | None:
        if val is None or pd.isna(val):
            return None
        f = float(val)
        if not math.isfinite(f):
            return None
        return round(f, decimals)

    def _resolve_column(self, col_map: dict[str, str], candidates: list[str]) -> str | None:
        for candidate in candidates:
            if candidate in col_map:
                return col_map[candidate]
        return None

    def _clean_text_series(self, series: pd.Series) -> pd.Series:
        cleaned = series.where(pd.notnull(series), None)
        return cleaned.apply(
            lambda x: str(x).strip() if x is not None and str(x).strip() != "" else None
        )

    def _to_numeric(self, series: pd.Series) -> pd.Series:
        if pd.api.types.is_numeric_dtype(series):
            return pd.to_numeric(series, errors="coerce")
        cleaned = (
            series.where(series.notna(), None)
            .astype(str)
            .str.strip()
            .str.replace(r"[₹$,\s]", "", regex=True)
        )
        return pd.to_numeric(cleaned, errors="coerce")

    def _resolve_mapped_column(
        self,
        role: str,
        role_to_col: dict[str, str],
        col_map: dict[str, str],
        candidates: list[str],
    ) -> str | None:
        if role in role_to_col:
            return role_to_col[role]
        return self._resolve_column(col_map, candidates)

    def build_dashboard_analytics(
        self,
        df: pd.DataFrame,
        filename: str | None = None,
        dataset_id: str | None = None,
        completeness: float | None = None,
        column_mappings: dict[str, str] | None = None,
    ) -> dict:
        """Dynamically calculate KPIs and chart series from the active dataset."""
        col_map = {
            str(col).strip().lower().replace(" ", "_"): str(col)
            for col in df.columns
        }

        role_to_col: dict[str, str] = {}
        for col_name, role in (column_mappings or {}).items():
            if role and role != "Unknown" and col_name in df.columns and role not in role_to_col:
                role_to_col[role] = col_name

        rev_col = self._resolve_mapped_column(
            "Revenue",
            role_to_col,
            col_map,
            ["revenue_inr", "revenue", "total_revenue", "sales_inr", "sales", "amount"],
        )
        cost_col = self._resolve_mapped_column(
            "Cost",
            role_to_col,
            col_map,
            ["cost_inr", "total_cost", "cost", "expense", "expenses"],
        )
        profit_col = self._resolve_mapped_column(
            "Profit",
            role_to_col,
            col_map,
            ["profit_inr", "profit", "net_profit"],
        )
        price_col = self._resolve_column(col_map, ["price", "unit_price"])
        units_col = self._resolve_mapped_column(
            "Quantity",
            role_to_col,
            col_map,
            ["units_sold", "quantity", "qty", "units", "volume"],
        )
        rating_col = self._resolve_mapped_column(
            "Rating",
            role_to_col,
            col_map,
            ["customer_rating", "rating", "avg_rating", "review_score", "score"],
        )
        company_col = self._resolve_mapped_column(
            "Company",
            role_to_col,
            col_map,
            ["company", "company_name", "brand", "vendor", "merchant", "client"],
        )
        if not company_col and "Customer" in role_to_col:
            company_col = role_to_col["Customer"]
        region_col = self._resolve_mapped_column(
            "Region",
            role_to_col,
            col_map,
            ["region", "state", "area", "territory", "location", "zone"],
        )
        category_col = self._resolve_mapped_column(
            "Category",
            role_to_col,
            col_map,
            ["product_category", "category", "product_type", "segment", "department"],
        )
        date_col = self._resolve_mapped_column(
            "Date",
            role_to_col,
            col_map,
            ["date", "order_date", "transaction_date", "sale_date", "month", "period", "timestamp"],
        )
        product_col = self._resolve_mapped_column(
            "Product",
            role_to_col,
            col_map,
            ["product_name", "product", "item_name", "item", "sku"],
        )

        # Derive numeric series safely
        units_series = self._to_numeric(df[units_col]) if units_col else None

        derived_from_price_qty = False
        rev_source = rev_col
        if rev_col and rev_col != price_col:
            rev_series = self._to_numeric(df[rev_col])
        elif price_col and units_series is not None:
            price_series = self._to_numeric(df[price_col])
            rev_series = price_series * units_series
            rev_source = f"{price_col} * {units_col}"
            derived_from_price_qty = True
        elif rev_col:
            rev_series = self._to_numeric(df[rev_col])
        else:
            rev_series = None

        cost_source = cost_col
        if cost_col:
            raw_cost = self._to_numeric(df[cost_col])
            # For unit-cost + quantity datasets (like Product,Category,Cost,Price,Quantity),
            # multiply unit cost by quantity so total cost aligns with total revenue.
            normalized_cost_name = cost_col.strip().lower().replace(" ", "_")
            if derived_from_price_qty and normalized_cost_name == "cost" and units_series is not None:
                cost_series = raw_cost * units_series
                cost_source = f"{cost_col} * {units_col}"
            else:
                cost_series = raw_cost
        else:
            cost_series = None

        # Compute KPIs
        rev_valid = int(rev_series.notna().sum()) if rev_series is not None else 0
        total_revenue = self._safe_float(rev_series.sum()) if rev_series is not None and rev_valid > 0 else None

        cost_valid = int(cost_series.notna().sum()) if cost_series is not None else 0
        total_cost = self._safe_float(cost_series.sum()) if cost_series is not None and cost_valid > 0 else None

        if total_revenue is not None and total_cost is not None:
            total_profit = round(total_revenue - total_cost, 2)
            profit_source = f"{rev_source} - {cost_source}"
            profit_valid = min(rev_valid, cost_valid)
        elif profit_col:
            p_series = pd.to_numeric(df[profit_col], errors="coerce")
            profit_valid = int(p_series.notna().sum())
            total_profit = self._safe_float(p_series.sum()) if profit_valid > 0 else None
            profit_source = profit_col
        else:
            total_profit = None
            profit_source = None
            profit_valid = 0

        if total_profit is not None and total_revenue is not None and total_revenue != 0:
            profit_margin = round((total_profit / total_revenue) * 100, 2)
        else:
            profit_margin = None

        units_valid = int(units_series.notna().sum()) if units_series is not None else 0
        total_units_sold = self._safe_float(units_series.sum(), 0) if units_series is not None and units_valid > 0 else None
        if total_units_sold is not None:
            total_units_sold = int(round(total_units_sold))

        rating_series = pd.to_numeric(df[rating_col], errors="coerce") if rating_col else None
        rating_valid = int(rating_series.notna().sum()) if rating_series is not None else 0
        avg_customer_rating = self._safe_float(rating_series.mean(), 2) if rating_series is not None and rating_valid > 0 else None

        company_series = self._clean_text_series(df[company_col]) if company_col else None
        company_valid = int(company_series.notna().sum()) if company_series is not None else 0
        num_companies = int(company_series.dropna().nunique()) if company_series is not None and company_valid > 0 else None

        region_series = self._clean_text_series(df[region_col]) if region_col else None
        region_valid = int(region_series.notna().sum()) if region_series is not None else 0
        num_regions = int(region_series.dropna().nunique()) if region_series is not None and region_valid > 0 else None

        category_series = self._clean_text_series(df[category_col]) if category_col else None
        category_valid = int(category_series.notna().sum()) if category_series is not None else 0
        num_product_categories = int(category_series.dropna().nunique()) if category_series is not None and category_valid > 0 else None

        kpis = {
            "total_revenue": {
                "available": total_revenue is not None,
                "value": total_revenue,
                "source_column": rev_source,
                "valid_rows": rev_valid,
            },
            "total_cost": {
                "available": total_cost is not None,
                "value": total_cost,
                "source_column": cost_source,
                "valid_rows": cost_valid,
            },
            "total_profit": {
                "available": total_profit is not None,
                "value": total_profit,
                "source_column": profit_source,
                "valid_rows": profit_valid,
            },
            "profit_margin": {
                "available": profit_margin is not None,
                "value": profit_margin,
                "source_column": profit_source,
                "valid_rows": profit_valid,
            },
            "total_units_sold": {
                "available": total_units_sold is not None,
                "value": total_units_sold,
                "source_column": units_col,
                "valid_rows": units_valid,
            },
            "avg_customer_rating": {
                "available": avg_customer_rating is not None,
                "value": avg_customer_rating,
                "source_column": rating_col,
                "valid_rows": rating_valid,
            },
            "num_companies": {
                "available": num_companies is not None,
                "value": num_companies,
                "source_column": company_col,
                "valid_rows": company_valid,
            },
            "num_regions": {
                "available": num_regions is not None,
                "value": num_regions,
                "source_column": region_col,
                "valid_rows": region_valid,
            },
            "num_product_categories": {
                "available": num_product_categories is not None,
                "value": num_product_categories,
                "source_column": category_col,
                "valid_rows": category_valid,
            },
        }

        # Build working frame for charts
        work = pd.DataFrame(index=df.index)
        if rev_series is not None:
            work["revenue"] = rev_series
        if cost_series is not None:
            work["cost"] = cost_series
        if units_series is not None:
            work["units"] = units_series
        if company_series is not None:
            work["company"] = company_series
        if region_series is not None:
            work["region"] = region_series
        if category_series is not None:
            work["category"] = category_series

        # 1. Revenue trends over time
        revenue_trend: list[dict] = []
        revenue_trend_granularity: str | None = None
        if date_col and rev_series is not None:
            parsed_dates = pd.to_datetime(df[date_col], errors="coerce")
            trend_df = pd.DataFrame({
                "dt": parsed_dates,
                "revenue": rev_series,
            })
            if cost_series is not None:
                trend_df["cost"] = cost_series
            trend_df = trend_df.dropna(subset=["dt", "revenue"])

            if not trend_df.empty:
                unique_days = trend_df["dt"].dt.normalize().nunique()
                all_first_of_month = bool((trend_df["dt"].dt.day == 1).all())
                if unique_days > 31 or all_first_of_month:
                    trend_df["period_key"] = trend_df["dt"].dt.to_period("M").astype(str)
                    revenue_trend_granularity = "monthly"
                else:
                    trend_df["period_key"] = trend_df["dt"].dt.strftime("%Y-%m-%d")
                    revenue_trend_granularity = "daily"

                agg_cols = {"revenue": "sum"}
                if "cost" in trend_df.columns:
                    agg_cols["cost"] = "sum"

                grouped = (
                    trend_df.groupby("period_key", as_index=False)
                    .agg(agg_cols)
                    .sort_values("period_key")
                )

                for _, row in grouped.iterrows():
                    rev_val = self._safe_float(row["revenue"]) or 0.0
                    cost_val = (
                        self._safe_float(row["cost"])
                        if "cost" in grouped.columns and pd.notna(row["cost"])
                        else None
                    )
                    profit_val = round(rev_val - cost_val, 2) if cost_val is not None else None
                    revenue_trend.append({
                        "period": str(row["period_key"]),
                        "revenue": rev_val,
                        "cost": cost_val,
                        "profit": profit_val,
                    })

        # Helper for categorical revenue breakdown
        def build_group_breakdown(group_key: str, limit: int | None = None) -> list[dict]:
            if group_key not in work.columns or "revenue" not in work.columns:
                return []
            sub = work.dropna(subset=[group_key, "revenue"])
            if sub.empty:
                return []
            agg_cols: dict[str, str] = {"revenue": "sum"}
            if "cost" in sub.columns:
                agg_cols["cost"] = "sum"
            if "units" in sub.columns:
                agg_cols["units"] = "sum"

            grouped = (
                sub.groupby(group_key, as_index=False)
                .agg(agg_cols)
                .sort_values("revenue", ascending=False)
            )
            if limit is not None:
                grouped = grouped.head(limit)

            items: list[dict] = []
            for _, row in grouped.iterrows():
                rev_val = self._safe_float(row["revenue"]) or 0.0
                cost_val = (
                    self._safe_float(row["cost"])
                    if "cost" in grouped.columns and pd.notna(row["cost"])
                    else None
                )
                profit_val = round(rev_val - cost_val, 2) if cost_val is not None else None
                item: dict = {
                    "name": str(row[group_key]),
                    "revenue": rev_val,
                    "cost": cost_val,
                    "profit": profit_val,
                }
                if group_key == "company":
                    item["units_sold"] = (
                        self._safe_float(row["units"], 0)
                        if "units" in grouped.columns and pd.notna(row["units"])
                        else None
                    )
                items.append(item)
            return items

        # 2. Revenue by region
        revenue_by_region = build_group_breakdown("region")

        # 3. Revenue by product category
        revenue_by_category = build_group_breakdown("category")

        # 4. Top-performing companies
        top_companies = build_group_breakdown("company", limit=10)

        # 5. Cost versus revenue comparison
        cost_vs_revenue: dict = {"available": False, "mode": None, "items": []}
        if total_revenue is not None and total_cost is not None:
            if revenue_trend and all(pt["cost"] is not None for pt in revenue_trend):
                cost_vs_revenue = {
                    "available": True,
                    "mode": "time",
                    "items": [
                        {
                            "label": pt["period"],
                            "revenue": pt["revenue"],
                            "cost": pt["cost"],
                            "profit": pt["profit"] if pt["profit"] is not None else round(pt["revenue"] - pt["cost"], 2),
                        }
                        for pt in revenue_trend
                    ],
                }
            elif revenue_by_category and all(it["cost"] is not None for it in revenue_by_category):
                cost_vs_revenue = {
                    "available": True,
                    "mode": "category",
                    "items": [
                        {
                            "label": it["name"],
                            "revenue": it["revenue"],
                            "cost": it["cost"],
                            "profit": it["profit"] if it["profit"] is not None else round(it["revenue"] - it["cost"], 2),
                        }
                        for it in revenue_by_category
                    ],
                }
            elif revenue_by_region and all(it["cost"] is not None for it in revenue_by_region):
                cost_vs_revenue = {
                    "available": True,
                    "mode": "region",
                    "items": [
                        {
                            "label": it["name"],
                            "revenue": it["revenue"],
                            "cost": it["cost"],
                            "profit": it["profit"] if it["profit"] is not None else round(it["revenue"] - it["cost"], 2),
                        }
                        for it in revenue_by_region
                    ],
                }
            elif top_companies and all(it["cost"] is not None for it in top_companies):
                cost_vs_revenue = {
                    "available": True,
                    "mode": "company",
                    "items": [
                        {
                            "label": it["name"],
                            "revenue": it["revenue"],
                            "cost": it["cost"],
                            "profit": it["profit"] if it["profit"] is not None else round(it["revenue"] - it["cost"], 2),
                        }
                        for it in top_companies
                    ],
                }
            else:
                cost_vs_revenue = {
                    "available": True,
                    "mode": "summary",
                    "items": [
                        {
                            "label": "Overall Totals",
                            "revenue": total_revenue,
                            "cost": total_cost,
                            "profit": total_profit if total_profit is not None else round(total_revenue - total_cost, 2),
                        }
                    ],
                }

        detected_columns = {
            "revenue_inr": rev_source,
            "cost_inr": cost_source,
            "units_sold": units_col,
            "customer_rating": rating_col,
            "company": company_col,
            "region": region_col,
            "product_category": category_col,
            "date": date_col,
        }

        missing_expected_columns = [
            col for col, mapped in detected_columns.items() if mapped is None
        ]

        has_any_business_metrics = any(metric["available"] for metric in kpis.values())

        total_cells = int(df.size)
        missing_cells = int(df.isnull().sum().sum())
        computed_completeness = (
            completeness
            if completeness is not None
            else (round((1 - missing_cells / total_cells) * 100, 2) if total_cells > 0 else 0.0)
        )

        # Build Simulator Context from active dataset
        products_list: list[str] = []
        if product_col:
            p_clean = self._clean_text_series(df[product_col]).dropna()
            products_list = [str(v) for v in p_clean.value_counts().head(20).index]

        categories_list: list[str] = []
        if category_col:
            c_clean = self._clean_text_series(df[category_col]).dropna()
            categories_list = [str(v) for v in c_clean.value_counts().head(20).index]

        regions_list: list[str] = []
        if region_col:
            r_clean = self._clean_text_series(df[region_col]).dropna()
            regions_list = [str(v) for v in r_clean.value_counts().head(20).index]

        avg_unit_cost: float | None = None
        if cost_col:
            if derived_from_price_qty:
                avg_unit_cost = self._safe_float(self._to_numeric(df[cost_col]).mean())
            elif cost_series is not None and units_series is not None:
                valid_units = units_series[units_series > 0]
                if not valid_units.empty and total_cost is not None:
                    avg_unit_cost = self._safe_float(total_cost / float(valid_units.sum()))
            elif cost_series is not None:
                avg_unit_cost = self._safe_float(cost_series.mean())

        avg_unit_price: float | None = None
        if price_col:
            avg_unit_price = self._safe_float(self._to_numeric(df[price_col]).mean())
        elif rev_series is not None and units_series is not None:
            valid_units = units_series[units_series > 0]
            if not valid_units.empty and total_revenue is not None:
                avg_unit_price = self._safe_float(total_revenue / float(valid_units.sum()))
        elif rev_series is not None:
            avg_unit_price = self._safe_float(rev_series.mean())

        latest_month: str | None = None
        if date_col:
            parsed_m = pd.to_datetime(df[date_col], errors="coerce", format="mixed").dropna()
            if not parsed_m.empty:
                latest_month = parsed_m.max().strftime("%Y-%m")

        simulator_context = {
            "available": bool(
                products_list
                or categories_list
                or regions_list
                or avg_unit_cost is not None
                or avg_unit_price is not None
            ),
            "products": products_list,
            "categories": categories_list,
            "regions": regions_list,
            "avg_cost": avg_unit_cost,
            "avg_price": avg_unit_price,
            "latest_month": latest_month,
        }

        return {
            "has_dataset": True,
            "dataset_id": dataset_id,
            "filename": filename,
            "rows": int(len(df)),
            "columns": int(len(df.columns)),
            "completeness": float(computed_completeness),
            "has_any_business_metrics": has_any_business_metrics,
            "available_columns": [str(c) for c in df.columns.tolist()],
            "detected_columns": detected_columns,
            "missing_expected_columns": missing_expected_columns,
            "kpis": kpis,
            "charts": {
                "revenue_trend": revenue_trend,
                "revenue_trend_available": len(revenue_trend) > 0,
                "revenue_trend_granularity": revenue_trend_granularity,
                "revenue_by_region": revenue_by_region,
                "revenue_by_region_available": len(revenue_by_region) > 0,
                "revenue_by_category": revenue_by_category,
                "revenue_by_category_available": len(revenue_by_category) > 0,
                "cost_vs_revenue": cost_vs_revenue,
                "top_companies": top_companies,
                "top_companies_available": len(top_companies) > 0,
            },
            "simulator_context": simulator_context,
        }


analytics_service = AnalyticsService()