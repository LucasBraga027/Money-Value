"""Distribution helpers on a quantile grid.

A country's distribution is stored as two parallel lists: population shares
`p` (in %, increasing) and welfare thresholds `q` (increasing), where `q[i]`
is the income below which `p[i]`% of the population lives.

Between grid points we interpolate linearly in log-income, which matches the
roughly log-normal body of income distributions. Above the last grid point
(P99) we assume a Pareto tail, the standard model for top incomes.
The same rules are implemented in web/src/distribution.ts.
"""

import math

ALPHA_BOUNDS = (1.2, 6.0)


def pareto_alpha(p: list[float], q: list[float], lower_pct: float = 90.0) -> float:
    """Pareto coefficient estimated from two upper quantiles.

    Under a Pareto tail, 1 - F(x) = C * x^(-alpha). With quantiles q_a < q_b
    at shares a < b: alpha = ln[(1-a)/(1-b)] / ln(q_b / q_a).
    For P90 and P99 this is ln(10) / ln(P99 / P90).
    """
    i = p.index(lower_pct)
    a, b = p[i] / 100, p[-1] / 100
    alpha = math.log((1 - a) / (1 - b)) / math.log(q[-1] / q[i])
    return min(max(alpha, ALPHA_BOUNDS[0]), ALPHA_BOUNDS[1])


def cdf(x: float, p: list[float], q: list[float], alpha: float) -> float:
    """Share of the population (%) with welfare below x."""
    if x <= 0:
        return 0.0
    if x < q[0]:
        return p[0] * x / q[0]
    if x >= q[-1]:
        return 100 - (100 - p[-1]) * (x / q[-1]) ** (-alpha)
    for i in range(len(q) - 1):
        if q[i] <= x < q[i + 1]:
            t = (math.log(x) - math.log(q[i])) / (math.log(q[i + 1]) - math.log(q[i]))
            return p[i] + t * (p[i + 1] - p[i])
    raise ValueError("unreachable: grid not increasing")


def quantile(share: float, p: list[float], q: list[float], alpha: float) -> float:
    """Welfare threshold below which `share`% of the population lives."""
    if not 0 < share < 100:
        raise ValueError("share must be in (0, 100)")
    if share < p[0]:
        return q[0] * share / p[0]
    if share >= p[-1]:
        return q[-1] * ((100 - p[-1]) / (100 - share)) ** (1 / alpha)
    for i in range(len(p) - 1):
        if p[i] <= share < p[i + 1]:
            t = (share - p[i]) / (p[i + 1] - p[i])
            return math.exp(math.log(q[i]) + t * (math.log(q[i + 1]) - math.log(q[i])))
    raise ValueError("unreachable: grid not increasing")


def palma_ratio(decile_shares: list[float]) -> float:
    """Income share of the top 10% divided by the share of the bottom 40%."""
    return decile_shares[9] / sum(decile_shares[:4])


def is_increasing(values: list[float]) -> bool:
    return all(b > a for a, b in zip(values, values[1:]))
