"""Project survey-based distributions from PIP's latest lineup year to the
reference year, using IMF WEO growth of real GDP per capita.

The projection is distribution-neutral: every quantile grows at the same
rate, so inequality is held at its last observed level.
"""


def gdp_per_capita_growth(gdp_growth: dict[int, float], population: dict[int, float], year: int):
    """Real GDP per capita growth in `year` as a fraction, or None if data are missing."""
    g = gdp_growth.get(year)
    pop, pop_prev = population.get(year), population.get(year - 1)
    if g is None or not pop or not pop_prev:
        return None
    return (1 + g / 100) / (pop / pop_prev) - 1


def growth_factor(
    gdp_growth: dict[int, float],
    population: dict[int, float],
    from_year: int,
    to_year: int,
    passthrough: float,
) -> tuple[float, list[int]]:
    """Cumulative factor applied to welfare between two years (1.0 when PIP
    already reaches the reference year).

    factor = product over t of (1 + passthrough * g_pc(t)), for t in
    (from_year, to_year]. Years without data contribute no growth and are
    returned in the second element so the site can flag them.
    """
    factor, missing = 1.0, []
    for year in range(from_year + 1, to_year + 1):
        g_pc = gdp_per_capita_growth(gdp_growth, population, year)
        if g_pc is None:
            missing.append(year)
            continue
        factor *= 1 + passthrough * g_pc
    return factor, missing
