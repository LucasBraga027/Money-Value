"""Model parameters. Everything the site shows is derived from these values.

They are exported in the metadata of the output file, so the website and
the methodology page always describe the parameters actually used.
"""

# The reference year (to which real incomes are projected) is not fixed: it
# is the year of the latest IPCA month, so prices and real incomes always
# refer to the same year. See build.reference_year().

# Share of national-accounts growth (real GDP per capita) assumed to reach
# household survey welfare when the pipeline has to extend PIP's projection.
# World Bank nowcasting work finds a pass-through of about 0.7 for
# consumption-based estimates and about 1 for income-based ones.
PASSTHROUGH = {"consumption": 0.7, "income": 1.0}

# PIP reports welfare in international dollars per person per day.
DAYS_PER_MONTH = 365 / 12

# Population shares (in %) at which PIP is asked for the welfare threshold.
# Denser where classes are cut and in the upper tail.
QUANTILE_GRID = [
    1, 2, 3, 4, 5, 7.5, 10, 12.5, 15, 20, 25, 30, 35, 40, 45, 50,
    55, 60, 65, 70, 75, 80, 85, 87.5, 90, 92.5, 95, 96, 97, 98, 99,
]

# Classes by rank in the national distribution (population percentiles).
# "lower" is the percentile at which the class starts.
PERCENTILE_CLASSES = [
    {"id": "very_low", "lower": 0},
    {"id": "low", "lower": 10},
    {"id": "middle", "lower": 30},
    {"id": "high", "lower": 70},
    {"id": "very_high", "lower": 90},
    {"id": "rich", "lower": 99},
]

# Classes by distance to the median (OECD-style). "lower" is a multiple of
# the national median. The rich class keeps the top-1% definition, so both
# modes share the same top cut.
MEDIAN_CLASSES = [
    {"id": "very_low", "lower_median_multiple": 0},
    {"id": "low", "lower_median_multiple": 0.5},
    {"id": "middle", "lower_median_multiple": 0.75},
    {"id": "high", "lower_median_multiple": 2.0},
    {"id": "very_high", "lower_median_multiple": 3.0},
    {"id": "rich", "lower_percentile": 99},
]

# World Bank international poverty lines, 2021 PPP dollars per person per day.
POVERTY_LINES = [
    {"id": "extreme", "usd_ppp_day": 3.00},
    {"id": "lmic", "usd_ppp_day": 4.20},
    {"id": "umic", "usd_ppp_day": 8.30},
]

# Currency units differ between PIP's PPP factors and today's exchange rates
# when a country redenominated or adopted the euro. PIP keeps the units of its
# survey series. A value is the number of current units per PIP unit
# (e.g. 1 EUR = 7.5345 HRK).
REDENOMINATIONS = {
    "HRV": {"from": "HRK", "to": "EUR", "new_per_old": 1 / 7.5345},
    "BGR": {"from": "BGN", "to": "EUR", "new_per_old": 1 / 1.95583},
    "SLE": {"from": "SLL", "to": "SLE", "new_per_old": 1 / 1000},
    "BLR": {"from": "BYR", "to": "BYN", "new_per_old": 1 / 10000},
    "MRT": {"from": "MRO", "to": "MRU", "new_per_old": 1 / 10},
}

# Plausibility band for the price level relative to the United States
# (PPP factor / market exchange rate). Outside it, the market-rate view is
# withheld because the conversion is almost certainly broken (redenomination,
# parallel exchange rates, hyperinflation).
PRICE_LEVEL_BOUNDS = (0.10, 3.0)

# When the IMF has not yet published inflation for the current year, carry
# the latest published rate forward for at most this many years (flagged on
# the site).
MAX_INFLATION_CARRY_YEARS = 1

# PPP base the site is built on. If PIP publishes a release on a newer base
# (a new ICP round), the build keeps using this one and reports it in
# meta.newer_ppp_available, because poverty lines and texts depend on it.
PPP_VERSION = "2021"

# Ties at the bottom of a distribution (incomes bottom-coded by the survey)
# are tolerated up to this population share and nudged apart.
MAX_TIE_SHARE = 5.0

# A projection from a survey older than this (in years before the reference
# year) is flagged as low confidence: decades of GDP growth say little about
# household incomes (e.g. an oil boom).
STALE_SURVEY_YEARS = 10

# Minimum number of countries PIP must return for a lineup year to be used.
MIN_COUNTRIES_LINEUP = 150
