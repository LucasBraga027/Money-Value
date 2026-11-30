"""IMF World Economic Outlook, through the DataMapper API.

Used for real GDP growth and population (to project incomes to the reference
year), consumer price inflation (to update local prices) and the implied
PPP conversion rate (to cross-check our price levels).
"""

import re

from ..http import get_json

BASE = "https://www.imf.org/external/datamapper/api/v1"
INDICATORS = {
    "gdp_growth": "NGDP_RPCH",  # real GDP growth, % per year
    "population": "LP",  # millions of people
    "inflation": "PCPIPCH",  # average consumer prices, % per year
    "ppp_rate": "PPPEX",  # implied PPP conversion rate, LCU per intl $
}


def fetch_indicator(code: str) -> dict[str, dict[int, float]]:
    """Return {iso3: {year: value}} for every country in the WEO."""
    payload = get_json(f"{BASE}/{code}")
    values = payload.get("values", {}).get(code, {})
    return {
        iso3: {int(year): float(v) for year, v in series.items() if v is not None}
        for iso3, series in values.items()
        if len(iso3) == 3
    }


def vintage() -> str:
    """WEO edition, e.g. 'October 2026'."""
    payload = get_json(f"{BASE}/indicators")
    source = payload["indicators"][INDICATORS["gdp_growth"]].get("source", "")
    match = re.search(r"\(([^)]+)\)", source)
    return match.group(1) if match else source


def fetch_all() -> dict:
    data = {name: fetch_indicator(code) for name, code in INDICATORS.items()}
    data["vintage"] = vintage()
    return data
