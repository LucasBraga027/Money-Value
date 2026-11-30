"""Fetch every source, project to the reference year and write the site data.

Usage:
    python -m moneyvalue.build            # fetch what changed, rebuild
    python -m moneyvalue.build --offline  # rebuild from cached raw files only
    python -m moneyvalue.build --refresh-pip  # force a new PIP download

Raw extracts are cached in data/raw/ (and versioned in git), so every
published number can be traced to the source files that produced it.
"""

import argparse
import csv
import json
import logging
from datetime import date, datetime, timezone
from pathlib import Path

from . import config, convert, nowcast, stats
from .sources import bcb, fx, imf, pip

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw"
OUT_JSON = ROOT / "web" / "public" / "data" / "countries.json"
OUT_CSV = ROOT / "data" / "thresholds_brl.csv"
REFERENCE = Path(__file__).resolve().parent / "reference" / "countries.json"

log = logging.getLogger("moneyvalue")


# --------------------------------------------------------------------------
# Fetching (with cache)
# --------------------------------------------------------------------------

def _read(name: str):
    path = RAW / name
    return json.loads(path.read_text()) if path.exists() else None


def _write(name: str, payload) -> None:
    RAW.mkdir(parents=True, exist_ok=True)
    (RAW / name).write_text(json.dumps(payload, ensure_ascii=False, indent=1, sort_keys=True) + "\n")


def reference_year() -> int:
    """Year of the latest IPCA month, so real incomes and prices share a year."""
    bcb_data = _read("bcb.json")
    if bcb_data and bcb_data.get("ipca_monthly"):
        return date.fromisoformat(bcb_data["ipca_monthly"][-1][0]).year
    return date.today().year


def fetch_pip(refresh: bool) -> None:
    """Download PIP when there is a new release, or once per reference year
    (PIP may have added lineup estimates for the new year)."""
    version, bases = pip.latest_version()
    year_wanted = reference_year()
    cached = _read("pip_quantiles.json")
    up_to_date = (cached and cached.get("version") == version and cached.get("grid") == config.QUANTILE_GRID
                  and cached.get("requested_year") == year_wanted)
    if up_to_date and not refresh:
        log.info("PIP %s already cached", version)
        if cached.get("ppp_bases") != bases:
            cached["ppp_bases"] = bases
            _write("pip_quantiles.json", cached)
        return
    log.info("Downloading PIP %s for %s", version, year_wanted)
    year = pip.find_lineup_year(version, year_wanted, year_wanted - 6)
    data = pip.fetch_quantiles(version, year, config.QUANTILE_GRID)
    data.update(requested_year=year_wanted, ppp_bases=bases)
    _write("pip_quantiles.json", data)
    _write("pip_surveys.json", {"version": version, "surveys": pip.latest_surveys(version)})


def fetch_imf() -> None:
    data = imf.fetch_all()
    keep_from = 2019
    trimmed = {
        name: {iso: {y: v for y, v in series.items() if y >= keep_from} for iso, series in values.items()}
        for name, values in data.items()
        if name != "vintage"
    }
    trimmed["vintage"] = data["vintage"]
    _write("imf_weo.json", trimmed)


def fetch_brazil() -> None:
    ipca = bcb.ipca_monthly()
    ptax_date, ptax = bcb.ptax_latest()
    _write("bcb.json", {
        "ipca_monthly": [[d.isoformat(), v] for d, v in ipca],
        "ptax": {"date": ptax_date.isoformat(), "brl_per_usd": ptax},
    })


def fetch_fx() -> None:
    fx_date, rates = fx.usd_rates()
    _write("fx.json", {"date": fx_date, "per_usd": rates})


# --------------------------------------------------------------------------
# Building
# --------------------------------------------------------------------------

def _int_keys(series: dict) -> dict[int, float]:
    return {int(k): v for k, v in series.items()}


def inflation_with_carry(series: dict[int, float], to_year: int) -> tuple[dict[int, float], list[int]]:
    """Fill the last missing year(s) with the latest published rate."""
    filled, carried = dict(series), []
    published = [y for y in filled if y <= to_year]
    if not published:
        return filled, carried
    last = max(published)
    for year in range(last + 1, min(to_year, last + config.MAX_INFLATION_CARRY_YEARS) + 1):
        filled[year] = filled[last]
        carried.append(year)
    return filled, carried


def ppp_2021_for(iso3, survey, imf_data):
    """PPP factor PIP used for the country's latest survey, or the IMF's
    GDP-based implied PPP rate for 2021 when PIP has none (no survey, or
    separate urban and rural PPPs as in China)."""
    if survey.get("ppp"):
        return survey["ppp"], "pip"
    imf_ppp = _int_keys(imf_data["ppp_rate"].get(iso3, {})).get(2021)
    return (imf_ppp, "imf_gdp") if imf_ppp else (None, None)


def market_conversion(iso3, ref, ppp_2021, ppp_source, imf_data, fx_rates, brl_per_usd, us_price_ratio, fx_day):
    """Market-rate factor and price levels for one country, or a reason it is withheld."""
    currency, currency_2021 = ref.get("currency"), ref.get("currency_2021")
    redenomination = config.REDENOMINATIONS.get(iso3) if ppp_source == "pip" else None
    new_per_old = redenomination["new_per_old"] if redenomination else 1.0
    if currency != currency_2021 and not redenomination:
        return None, "currency_change"
    if not currency or currency not in fx_rates:
        return None, "no_exchange_rate"
    if not ppp_2021:
        return None, "no_ppp"
    inflation, carried = inflation_with_carry(_int_keys(imf_data["inflation"].get(iso3, {})), fx_day.year)
    price_ratio = convert.price_ratio_at(inflation, fx_day)
    if price_ratio is None:
        return None, "no_inflation"

    lcu_per_usd = fx_rates[currency]
    level_us = convert.price_level_vs_us(ppp_2021, price_ratio, new_per_old, lcu_per_usd, us_price_ratio)
    result = {"price_level_us": level_us, "currency": currency, "inflation_carried": carried}
    imf_ppp = _int_keys(imf_data["ppp_rate"].get(iso3, {})).get(fx_day.year)
    if imf_ppp:  # diagnostic only: IMF units sometimes differ (e.g. Liberia in USD)
        result["price_level_us_imf_gdp"] = imf_ppp / lcu_per_usd
    low, high = config.PRICE_LEVEL_BOUNDS
    if not low <= level_us <= high:
        return result, "implausible_price_level"
    result["factor"] = convert.market_view_factor(ppp_2021, price_ratio, new_per_old, lcu_per_usd, brl_per_usd)
    return result, None


def low_confidence(survey: dict, meta: dict, ref_year: int) -> str | None:
    """Why a country's 2026 estimate deserves caution, if it does."""
    if not survey or meta.get("estimation_type") == "CMD estimation":
        return "no_survey"
    if survey.get("reporting_year") and survey["reporting_year"] < ref_year - config.STALE_SURVEY_YEARS:
        return "old_survey"
    return None


def clean_quantiles(q: list, grid: list[float]) -> list[float] | None:
    """Validate a quantile grid; nudge apart ties caused by bottom-coding."""
    if any(v is None or v <= 0 for v in q):
        return None
    out = list(q)
    for i in range(1, len(out)):
        if out[i] <= out[i - 1]:
            if grid[i] > config.MAX_TIE_SHARE:
                return None
            out[i] = out[i - 1] * 1.0001
    return out


def median_class_shares(p, q, alpha, median):
    """Population share (%) in each OECD-style class of config.MEDIAN_CLASSES."""
    cuts = [stats.cdf(c["lower_median_multiple"] * median, p, q, alpha)
            for c in config.MEDIAN_CLASSES[1:-1]]
    cuts = [min(c, 99.0) for c in cuts] + [99.0]
    bounds = [0.0] + cuts + [100.0]
    return [round(b - a, 2) for a, b in zip(bounds, bounds[1:])]


def build() -> dict:
    reference = json.loads(REFERENCE.read_text())
    pip_data, surveys = _read("pip_quantiles.json"), _read("pip_surveys.json") or {}
    imf_data, bcb_data, fx_data = _read("imf_weo.json"), _read("bcb.json"), _read("fx.json")
    if not all([pip_data, imf_data, bcb_data, fx_data]):
        raise SystemExit("Missing raw data: run without --offline first")

    grid = pip_data["grid"]
    lineup_year = pip_data["year"]
    ipca = [(date.fromisoformat(d), v) for d, v in bcb_data["ipca_monthly"]]
    brazil_price_ratio, price_month = convert.ipca_ratio(ipca)
    ref_year = price_month.year
    brl_per_usd = bcb_data["ptax"]["brl_per_usd"]
    fx_rates = dict(fx_data["per_usd"])
    fx_rates["BRL"] = brl_per_usd  # official PTAX for the real
    fx_day = date.fromisoformat(fx_data["date"])
    us_inflation, _ = inflation_with_carry(_int_keys(imf_data["inflation"]["USA"]), fx_day.year)
    us_price_ratio = convert.price_ratio_at(us_inflation, fx_day)
    # Brazil's IPCA index refers to the middle of the latest month.
    us_price_ratio_ipca_month = convert.price_ratio_at(us_inflation, price_month.replace(day=15))

    survey_rows = surveys.get("surveys", {})
    ppp_brazil = survey_rows["BRA"]["ppp"]
    ppp_factor = convert.ppp_view_factor(ppp_brazil, brazil_price_ratio)

    regions = {e["meta"]["region_code"]: e["meta"]["region_name"] for e in pip_data["countries"].values()
               if e["meta"].get("region_code")}
    countries, skipped = [], {}
    for iso3, entry in sorted(pip_data["countries"].items()):
        meta, ref = entry["meta"], reference.get(iso3, {})
        survey = survey_rows.get(iso3, {})
        q_lineup = clean_quantiles([entry["q"].get(str(p)) for p in grid], grid)
        if q_lineup is None:
            skipped[iso3] = "invalid_quantiles"
            continue

        # PIP already nowcasts to the reference year; this only bridges a gap
        # when its latest lineup year is older.
        growth, missing = nowcast.growth_factor(
            _int_keys(imf_data["gdp_growth"].get(iso3, {})),
            _int_keys(imf_data["population"].get(iso3, {})),
            lineup_year, ref_year, config.PASSTHROUGH.get(meta.get("welfare_type"), 1.0),
        )
        q = [v * growth for v in q_lineup]
        alpha = stats.pareto_alpha(grid, q)
        median = q[grid.index(50)]
        ppp_2021, ppp_source = ppp_2021_for(iso3, survey, imf_data)

        if iso3 == "BRA":
            level_br = convert.price_level_vs_us(ppp_brazil, brazil_price_ratio, 1.0, brl_per_usd,
                                                 us_price_ratio_ipca_month)
            market, market_note = {"factor": ppp_factor, "price_level_us": level_br, "currency": "BRL"}, None
        else:
            market, market_note = market_conversion(iso3, ref, ppp_2021, ppp_source, imf_data, fx_rates,
                                                    brl_per_usd, us_price_ratio, fx_day)
        market = market or {}
        deciles = survey.get("deciles") or []

        countries.append({
            "iso3": iso3,
            "iso2": ref.get("iso2"),
            "num": ref.get("num"),
            "name": {"pt": ref.get("name_pt") or meta.get("country_name"),
                     "en": ref.get("name_en") or meta.get("country_name")},
            "region": meta.get("region_code"),
            "welfare_type": meta.get("welfare_type"),
            "coverage": meta.get("reporting_level") or meta.get("survey_coverage"),
            "estimate_type": meta.get("estimate_type") or meta.get("estimation_type"),
            "modeled": not survey or meta.get("estimation_type") == "CMD estimation",
            "low_confidence": low_confidence(survey, meta, ref_year),
            "distribution_type": meta.get("distribution_type"),
            "survey": {"year": survey.get("reporting_year"), "name": survey.get("survey_acronym"),
                       "welfare_type": survey.get("welfare_type")},
            "population_m": round(meta["reporting_pop"] / 1e6, 2) if meta.get("reporting_pop") else None,
            "gini": survey.get("gini"),
            "palma": round(stats.palma_ratio(deciles), 3) if len(deciles) == 10 and all(deciles) else None,
            "top10_share": deciles[9] if len(deciles) == 10 else None,
            "bottom40_share": round(sum(deciles[:4]), 4) if len(deciles) == 10 and all(deciles) else None,
            "mean_to_median": round(meta["mean"] / meta["median"], 3) if meta.get("mean") and meta.get("median") else None,
            "p90_p10": round(q[grid.index(90)] / q[grid.index(10)], 3),
            "alpha": round(alpha, 3),
            "growth": {"factor": round(growth, 5), "from": lineup_year, "to": ref_year,
                       "missing_years": missing},
            "q": [round(v, 4) for v in q],
            "median_class_shares": median_class_shares(grid, q, alpha, median),
            "ppp_2021": ppp_2021,
            "ppp_source": ppp_source,
            "inflation_carried": market.get("inflation_carried") or [],
            "conv": {"ppp": round(ppp_factor, 4),
                     "market": round(market["factor"], 4) if market.get("factor") else None},
            "price_level_us": round(market["price_level_us"], 3) if market.get("price_level_us") else None,
            "price_level_us_imf_gdp": round(market["price_level_us_imf_gdp"], 3) if market.get("price_level_us_imf_gdp") else None,
            "currency": market.get("currency") or ref.get("currency"),
            "market_note": market_note,
        })

    meta = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "reference_year": ref_year,
        "price_month": price_month.strftime("%Y-%m"),
        "grid": grid,
        "passthrough": config.PASSTHROUGH,
        "stale_survey_years": config.STALE_SURVEY_YEARS,
        "days_per_month": config.DAYS_PER_MONTH,
        "percentile_classes": config.PERCENTILE_CLASSES,
        "median_classes": config.MEDIAN_CLASSES,
        "poverty_lines": config.POVERTY_LINES,
        "regions": regions,
        "brazil": {"ppp_2021": ppp_brazil, "ipca_ratio_vs_2021": round(brazil_price_ratio, 5),
                   "brl_per_usd": brl_per_usd, "ptax_date": bcb_data["ptax"]["date"]},
        "sources": {
            "pip_version": pip_data["version"],
            "pip_lineup_year": lineup_year,
            "weo_vintage": imf_data["vintage"],
            "ipca_latest": price_month.strftime("%Y-%m"),
            "fx_date": fx_data["date"],
        },
        "skipped": skipped,
        "newer_ppp_available": any(b > config.PPP_VERSION for b in pip_data.get("ppp_bases", [])),
        "price_level_validation": price_level_validation(countries),
    }
    return {"meta": meta, "countries": countries}


def _ranks(values: list[float]) -> list[float]:
    order = sorted(range(len(values)), key=values.__getitem__)
    ranks = [0.0] * len(values)
    for rank, i in enumerate(order):
        ranks[i] = float(rank)
    return ranks


def price_level_validation(countries: list[dict]) -> dict | None:
    """Spearman correlation between our consumption-PPP price levels and the
    IMF's GDP-PPP price levels: an external check on the market conversion."""
    from statistics import correlation
    pairs = [(c["price_level_us"], c["price_level_us_imf_gdp"]) for c in countries
             if c["price_level_us"] and c["price_level_us_imf_gdp"] and not c["modeled"]]
    if len(pairs) < 10:
        return None
    ours, imf = zip(*pairs)
    return {"spearman": round(correlation(_ranks(list(ours)), _ranks(list(imf))), 3), "n": len(pairs)}


def write_outputs(result: dict) -> None:
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n")

    grid = result["meta"]["grid"]
    cuts = [c["lower"] for c in config.PERCENTILE_CLASSES[1:]]
    with OUT_CSV.open("w", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow(["iso3", "country", "welfare_type", "gini", "median_brl_ppp"]
                        + [f"p{c}_brl_ppp" for c in cuts] + ["median_brl_market"]
                        + [f"p{c}_brl_market" for c in cuts])
        for c in result["countries"]:
            q = c["q"]
            ppp = [round(q[grid.index(p)] * c["conv"]["ppp"]) for p in [50] + cuts]
            mkt = c["conv"]["market"]
            market = [round(q[grid.index(p)] * mkt) if mkt else "" for p in [50] + cuts]
            writer.writerow([c["iso3"], c["name"]["en"], c["welfare_type"], c["gini"]] + ppp + market)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--offline", action="store_true", help="use cached raw files only")
    parser.add_argument("--refresh-pip", action="store_true", help="download PIP even if cached")
    parser.add_argument("--skip-pip", action="store_true", help="do not contact PIP (use cache)")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

    failed = []
    if not args.offline:
        # Banco Central first: the IPCA month sets the reference year PIP is asked for.
        steps = [("bcb", fetch_brazil), ("imf", fetch_imf), ("fx", fetch_fx)]
        if not args.skip_pip:
            steps.insert(1, ("pip", lambda: fetch_pip(args.refresh_pip)))
        # A source that is down must not stop the daily update: the build
        # falls back to the last cached extract and the site says so.
        for name, step in steps:
            try:
                step()
            except Exception as exc:  # noqa: BLE001
                log.error("Fetching %s failed, using cached data: %s", name, exc)
                failed.append(name)

    result = build()
    result["meta"]["sources_failed"] = failed
    write_outputs(result)
    notes = {}
    for c in result["countries"]:
        if c["market_note"]:
            notes.setdefault(c["market_note"], []).append(c["iso3"])
    log.info("Wrote %s countries (%s skipped). Market view withheld: %s",
             len(result["countries"]), len(result["meta"]["skipped"]), notes)
    if result["meta"]["newer_ppp_available"]:
        log.warning("PIP publishes a PPP base newer than %s: review config.PPP_VERSION and poverty lines",
                    config.PPP_VERSION)


if __name__ == "__main__":
    main()
