"""Turn PIP welfare (2021 international dollars per person per day) into
Brazilian reais per person per month.

Two conversions are produced for every country:

* PPP view: the amount of reais that buys, in Brazil today, what the
  threshold buys in that country. It depends only on Brazil's 2021 PPP
  factor and Brazilian inflation since 2021, because PIP welfare is already
  expressed in real terms.

* Market view: the amount of reais you would need to convert at today's
  exchange rate to have the threshold in local currency. It uses the
  country's own 2021 PPP factor, its inflation since 2021 and current
  exchange rates. Dividing it by the PPP view gives the country's price
  level relative to Brazil.
"""

from datetime import date
from statistics import fmean

from .config import DAYS_PER_MONTH


def ipca_ratio(monthly: list[tuple[date, float]]) -> tuple[float, date]:
    """Price level of the latest month relative to the 2021 average.

    Builds an index (December 2020 = 1) by chaining monthly changes, then
    divides the latest value by the mean of the twelve 2021 values, the
    base period of the 2021 PPPs.
    """
    index, level = [], 1.0
    for month, change in sorted(monthly):
        level *= 1 + change / 100
        index.append((month, level))
    base = [v for m, v in index if m.year == 2021]
    if len(base) != 12:
        raise ValueError("IPCA series must cover all of 2021")
    latest_month, latest = index[-1]
    return latest / fmean(base), latest_month


def cpi_ratio(inflation: dict[int, float], to_year: int) -> float | None:
    """Average price level in `to_year` relative to 2021, chaining annual
    average inflation rates. None if any year is missing."""
    ratio = 1.0
    if to_year < 2021:
        return None
    for year in range(2022, to_year + 1):
        if year not in inflation:
            return None
        ratio *= 1 + inflation[year] / 100
    return ratio


def price_ratio_at(inflation: dict[int, float], when: date) -> float | None:
    """Price level on a given date relative to the 2021 average.

    Annual average inflation describes average price levels, which we place
    at mid-year (1 July). Between two mid-years the level grows geometrically
    at the later year's rate. This keeps local prices on the same date as the
    exchange rate they are divided by: in a country with 30% inflation, the
    annual average understates November prices by about 12%.
    """
    year = when.year
    level = cpi_ratio(inflation, year)
    if level is None:
        return None
    t = (when - date(year, 7, 1)).days / 365.25
    rate = inflation.get(year + 1, inflation[year]) if t >= 0 else inflation.get(year, 0.0)
    return level * (1 + rate / 100) ** t


def ppp_view_factor(ppp_brazil_2021: float, brazil_price_ratio: float) -> float:
    """Reais per month for each 2021 PPP dollar per day."""
    return DAYS_PER_MONTH * ppp_brazil_2021 * brazil_price_ratio


def market_view_factor(
    ppp_country_2021: float,
    country_price_ratio: float,
    new_units_per_old: float,
    lcu_per_usd: float,
    brl_per_usd: float,
) -> float:
    """Reais per month, at market exchange rates, for each 2021 PPP dollar per day."""
    lcu_per_month = DAYS_PER_MONTH * ppp_country_2021 * country_price_ratio * new_units_per_old
    return lcu_per_month / lcu_per_usd * brl_per_usd


def price_level_vs_us(
    ppp_country_2021: float,
    country_price_ratio: float,
    new_units_per_old: float,
    lcu_per_usd: float,
    us_price_ratio: float,
) -> float:
    """Price level relative to the United States (1.0 = as expensive as the US).

    PPP factor updated to today divided by the market exchange rate, both
    measured against the US dollar.
    """
    ppp_today = ppp_country_2021 * country_price_ratio * new_units_per_old / us_price_ratio
    return ppp_today / lcu_per_usd
