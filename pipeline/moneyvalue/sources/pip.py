"""World Bank Poverty and Inequality Platform (PIP) API, 2021 PPPs.

We ask PIP for the welfare threshold below which a given share of the
population lives (`popshare`), for every country, in a common lineup year
(`fill_gaps=true`: survey distributions interpolated or extrapolated to that
year with national-accounts growth). One request per grid point returns the
threshold for all countries at once.
"""

import logging

from ..config import MIN_COUNTRIES_LINEUP, PPP_VERSION
from ..http import get_json

BASE = "https://api.worldbank.org/pip/v1"

log = logging.getLogger(__name__)

# Fields kept from lineup rows (projected to a common year; no inequality
# statistics) and from survey rows (actual surveys, with Gini, decile shares
# and the PPP factor used). All are optional: PIP adds fields over time.
LINEUP_FIELDS = [
    "country_code", "country_name", "region_code", "region_name", "reporting_year",
    "reporting_level", "welfare_type", "survey_coverage", "estimation_type", "estimate_type",
    "distribution_type", "mean", "median", "reporting_pop",
]
SURVEY_FIELDS = [
    "reporting_year", "reporting_level", "survey_year", "survey_acronym", "survey_coverage",
    "welfare_type", "comparable_spell", "gini", "mld", "polarization", "mean", "median", "ppp", "cpi",
]
DECILES = [f"decile{i}" for i in range(1, 11)]


def latest_version() -> tuple[str, list[str]]:
    """Most recent production release on our PPP base, and every PPP base
    PIP currently publishes (to detect a new ICP round)."""
    versions = [v for v in get_json(f"{BASE}/versions") if v.get("identity") == "PROD"]
    ours = [v for v in versions if v.get("ppp_version") == PPP_VERSION]
    bases = sorted({str(v.get("ppp_version")) for v in versions if v.get("ppp_version")})
    return max(ours, key=lambda v: v["release_version"])["version"], bases


def _query(version: str, year: int, popshare: float) -> list[dict]:
    params = {
        "country": "all",
        "year": year,
        "fill_gaps": "true",
        "popshare": f"{popshare:.4f}",
        "ppp_version": PPP_VERSION,
        "version": version,
    }
    rows = get_json(f"{BASE}/pip", params=params, timeout=300, pause=3.0)
    return rows if isinstance(rows, list) else []


def _pick_level(rows: list[dict]) -> dict[str, dict]:
    """One row per country: national estimates if available, else the only level."""
    chosen: dict[str, dict] = {}
    for row in rows:
        iso3 = row.get("country_code")
        if not iso3:
            continue
        current = chosen.get(iso3)
        if current is None or (row.get("reporting_level") == "national" and current.get("reporting_level") != "national"):
            chosen[iso3] = row
    return chosen


def find_lineup_year(version: str, latest_candidate: int, earliest_candidate: int) -> int:
    """Most recent year for which PIP has lineup estimates for most countries."""
    for year in range(latest_candidate, earliest_candidate - 1, -1):
        try:
            n = len(_pick_level(_query(version, year, 0.5)))
        except Exception as exc:  # PIP answers 4xx for years outside its range
            log.info("PIP year %s unavailable: %s", year, exc)
            continue
        log.info("PIP lineup %s: %s countries", year, n)
        if n >= MIN_COUNTRIES_LINEUP:
            return year
    raise RuntimeError("No PIP lineup year with enough countries")


def fetch_quantiles(version: str, year: int, grid: list[float]) -> dict:
    """Thresholds at each grid share, plus survey metadata, for every country.

    Returns {"version", "year", "grid", "countries": {iso3: {meta..., "q": [...]}}}.
    """
    countries: dict[str, dict] = {}
    for pct in grid:
        rows = _pick_level(_query(version, year, pct / 100))
        log.info("PIP popshare %.1f%%: %s countries", pct, len(rows))
        for iso3, row in rows.items():
            entry = countries.setdefault(iso3, {"q": {}})
            if "meta" not in entry:
                entry["meta"] = {k: row.get(k) for k in LINEUP_FIELDS}
            entry["q"][str(pct)] = row.get("poverty_line")
    return {"version": version, "year": year, "grid": grid, "countries": countries}


def latest_surveys(version: str) -> dict[str, dict]:
    """Most recent actual survey of each country, with inequality statistics
    and the PPP factor PIP used to convert it."""
    params = {"country": "all", "year": "all", "povline": 3, "ppp_version": PPP_VERSION, "version": version}
    rows = get_json(f"{BASE}/pip", params=params, timeout=300, pause=3.0)
    by_year: dict[str, list[dict]] = {}
    for row in rows:
        by_year.setdefault(row["country_code"], []).append(row)
    latest = {}
    for iso3, country_rows in by_year.items():
        last_year = max(r["reporting_year"] for r in country_rows)
        row = next(iter(_pick_level([r for r in country_rows if r["reporting_year"] == last_year]).values()))
        latest[iso3] = {k: row.get(k) for k in SURVEY_FIELDS}
        latest[iso3]["deciles"] = [row.get(d) for d in DECILES]
    return latest
