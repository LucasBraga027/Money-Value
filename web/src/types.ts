export type Lang = "pt" | "en";
export type ClassMode = "percentile" | "median";
export type CurrencyView = "ppp" | "market";
export type ClassId = "very_low" | "low" | "middle" | "high" | "very_high" | "rich";

export const CLASS_IDS: ClassId[] = ["very_low", "low", "middle", "high", "very_high", "rich"];

export interface Country {
  iso3: string;
  iso2: string | null;
  num: string | null;
  name: Record<Lang, string>;
  region: string | null;
  welfare_type: "income" | "consumption" | null;
  coverage: string | null;
  estimate_type: string | null;
  /** No household survey: distribution imputed by the World Bank. */
  modeled: boolean;
  /** Why the estimate deserves caution: no survey, or a survey too old to project from. */
  low_confidence: "no_survey" | "old_survey" | null;
  distribution_type: string | null;
  survey: { year: number | null; name: string | null; welfare_type: string | null };
  population_m: number | null;
  gini: number | null;
  palma: number | null;
  top10_share: number | null;
  bottom40_share: number | null;
  mean_to_median: number | null;
  p90_p10: number;
  alpha: number;
  growth: { factor: number; from: number; to: number; missing_years: number[] };
  /** Welfare thresholds on the grid, 2021 PPP dollars per person per day, reference year. */
  q: number[];
  median_class_shares: number[];
  ppp_2021: number | null;
  ppp_source: "pip" | "imf_gdp" | null;
  inflation_carried: number[];
  price_level_us_imf_gdp: number | null;
  /** Reais per person per month for each 2021 PPP dollar per day. */
  conv: { ppp: number; market: number | null };
  price_level_us: number | null;
  currency: string | null;
  market_note: string | null;
}

export interface Meta {
  generated_at: string;
  reference_year: number;
  price_month: string;
  grid: number[];
  passthrough: { consumption: number; income: number };
  stale_survey_years: number;
  days_per_month: number;
  poverty_lines: { id: string; usd_ppp_day: number }[];
  regions: Record<string, string>;
  price_level_validation: { spearman: number; n: number } | null;
  newer_ppp_available?: boolean;
  sources_failed?: string[];
  brazil: { ppp_2021: number; ipca_ratio_vs_2021: number; brl_per_usd: number; ptax_date: string };
  sources: {
    pip_version: string;
    pip_lineup_year: number;
    weo_vintage: string;
    ipca_latest: string;
    fx_date: string;
  };
}

export interface Dataset {
  meta: Meta;
  countries: Country[];
}
