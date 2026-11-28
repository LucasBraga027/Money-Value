import math

import pytest

from moneyvalue import stats
from moneyvalue.config import QUANTILE_GRID


def pareto_grid(alpha=2.0, xm=1.0, grid=QUANTILE_GRID):
    """Quantiles of an exact Pareto distribution: Q(p) = xm * (1 - p)^(-1/alpha)."""
    return [xm * (1 - p / 100) ** (-1 / alpha) for p in grid]


def lognormal_grid(mu=2.0, sigma=0.8, grid=QUANTILE_GRID):
    from statistics import NormalDist
    z = NormalDist()
    return [math.exp(mu + sigma * z.inv_cdf(p / 100)) for p in grid]


def test_pareto_alpha_recovers_true_coefficient():
    q = pareto_grid(alpha=2.5)
    assert stats.pareto_alpha(QUANTILE_GRID, q) == pytest.approx(2.5, rel=1e-9)


def test_pareto_alpha_is_bounded():
    q = pareto_grid(alpha=0.8)
    assert stats.pareto_alpha(QUANTILE_GRID, q) == stats.ALPHA_BOUNDS[0]


def test_cdf_hits_grid_points_exactly():
    q = lognormal_grid()
    alpha = stats.pareto_alpha(QUANTILE_GRID, q)
    for p, x in zip(QUANTILE_GRID, q):
        assert stats.cdf(x, QUANTILE_GRID, q, alpha) == pytest.approx(p)


@pytest.mark.parametrize("share", [0.5, 3.3, 27.0, 50.0, 88.8, 99.0, 99.5, 99.9])
def test_quantile_is_inverse_of_cdf(share):
    q = lognormal_grid()
    alpha = stats.pareto_alpha(QUANTILE_GRID, q)
    x = stats.quantile(share, QUANTILE_GRID, q, alpha)
    assert stats.cdf(x, QUANTILE_GRID, q, alpha) == pytest.approx(share)


def test_pareto_tail_is_exact_for_pareto_data():
    alpha = 3.0
    q = pareto_grid(alpha=alpha)
    true_p999 = (1 - 0.999) ** (-1 / alpha)
    assert stats.quantile(99.9, QUANTILE_GRID, q, alpha) == pytest.approx(true_p999)


def test_log_interpolation_is_close_for_lognormal():
    from statistics import NormalDist
    q = lognormal_grid(mu=2.0, sigma=0.8)
    alpha = stats.pareto_alpha(QUANTILE_GRID, q)
    true_q = math.exp(2.0 + 0.8 * NormalDist().inv_cdf(0.33))
    assert stats.quantile(33, QUANTILE_GRID, q, alpha) == pytest.approx(true_q, rel=0.01)


def test_cdf_is_monotonic_and_bounded():
    q = lognormal_grid()
    alpha = stats.pareto_alpha(QUANTILE_GRID, q)
    xs = [q[0] * 0.01 * 1.1 ** k for k in range(200)]
    values = [stats.cdf(x, QUANTILE_GRID, q, alpha) for x in xs]
    assert all(b >= a for a, b in zip(values, values[1:]))
    assert 0 <= values[0] and values[-1] < 100


def test_palma_ratio():
    deciles = [0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.09, 0.12, 0.17, 0.35]
    assert stats.palma_ratio(deciles) == pytest.approx(0.35 / 0.14)


def test_is_increasing():
    assert stats.is_increasing([1, 2, 3])
    assert not stats.is_increasing([1, 2, 2])
