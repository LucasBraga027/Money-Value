from datetime import date

import pytest

from moneyvalue import convert, nowcast
from moneyvalue.build import median_class_shares
from moneyvalue.config import DAYS_PER_MONTH, QUANTILE_GRID
from moneyvalue import stats


def months(year, values):
    return [(date(year, m + 1, 1), v) for m, v in enumerate(values)]


def test_ipca_ratio_without_inflation_after_2021_is_relative_to_2021_mean():
    # 1% per month during 2021, zero afterwards.
    series = months(2021, [1.0] * 12) + months(2022, [0.0] * 12)
    ratio, latest = convert.ipca_ratio(series)
    index_2021 = [1.01 ** k for k in range(1, 13)]
    assert ratio == pytest.approx(1.01 ** 12 / (sum(index_2021) / 12))
    assert latest == date(2022, 12, 1)


def test_ipca_ratio_requires_full_2021():
    with pytest.raises(ValueError):
        convert.ipca_ratio(months(2021, [0.5] * 6))


def test_cpi_ratio_chains_annual_inflation():
    assert convert.cpi_ratio({2022: 10, 2023: 5, 2024: 0}, 2024) == pytest.approx(1.1 * 1.05)
    assert convert.cpi_ratio({2022: 10}, 2024) is None


def test_ppp_view_factor():
    assert convert.ppp_view_factor(2.5, 1.2) == pytest.approx(DAYS_PER_MONTH * 2.5 * 1.2)


def test_market_and_price_level_are_consistent():
    # Country with PPP 4 LCU/$ in 2021, prices up 10%, exchange rate 8 LCU/$.
    # US prices up 10% too, so the price level vs the US is 4 * 1.1 / 1.1 / 8 = 0.5.
    level = convert.price_level_vs_us(4.0, 1.1, 1.0, 8.0, 1.1)
    assert level == pytest.approx(0.5)
    factor = convert.market_view_factor(4.0, 1.1, 1.0, 8.0, 5.0)
    assert factor == pytest.approx(DAYS_PER_MONTH * 4.0 * 1.1 / 8.0 * 5.0)


def test_redenomination_scales_ppp():
    old = convert.market_view_factor(7.5345, 1.0, 1 / 7.5345, 0.9, 5.0)
    new = convert.market_view_factor(1.0, 1.0, 1.0, 0.9, 5.0)
    assert old == pytest.approx(new)


def test_growth_factor_uses_per_capita_growth_and_passthrough():
    gdp = {2025: 3.0, 2026: 2.0}
    pop = {2024: 100.0, 2025: 101.0, 2026: 102.0}
    factor, missing = nowcast.growth_factor(gdp, pop, 2024, 2026, 0.7)
    g25 = 1.03 / 1.01 - 1
    g26 = 1.02 / (102 / 101) - 1
    assert factor == pytest.approx((1 + 0.7 * g25) * (1 + 0.7 * g26))
    assert missing == []


def test_growth_factor_is_one_when_already_at_reference_year():
    assert nowcast.growth_factor({}, {}, 2026, 2026, 0.7) == (1.0, [])


def test_growth_factor_flags_missing_years():
    factor, missing = nowcast.growth_factor({2026: 2.0}, {2025: 1.0, 2026: 1.0}, 2024, 2026, 0.7)
    assert missing == [2025]
    assert factor == pytest.approx(1 + 0.7 * 0.02)


def test_median_class_shares_sum_to_100_and_rich_is_top_1():
    from statistics import NormalDist
    import math
    z = NormalDist()
    q = [math.exp(2 + 0.9 * z.inv_cdf(p / 100)) for p in QUANTILE_GRID]
    alpha = stats.pareto_alpha(QUANTILE_GRID, q)
    shares = median_class_shares(QUANTILE_GRID, q, alpha, q[QUANTILE_GRID.index(50)])
    assert sum(shares) == pytest.approx(100, abs=0.05)
    assert shares[-1] == pytest.approx(1.0)
    # Under a log-normal, the share below half the median is Phi(ln 0.5 / sigma).
    assert shares[0] == pytest.approx(100 * z.cdf(math.log(0.5) / 0.9), abs=0.6)


def test_price_ratio_at_mid_year_equals_annual_average():
    inflation = {2022: 10.0, 2023: 20.0, 2024: 30.0}
    assert convert.price_ratio_at(inflation, date(2023, 7, 1)) == pytest.approx(1.1 * 1.2)


def test_price_ratio_at_moves_with_next_year_inflation_after_mid_year():
    inflation = {2022: 10.0, 2023: 20.0, 2024: 30.0}
    when = date(2023, 12, 31)
    t = (when - date(2023, 7, 1)).days / 365.25
    assert convert.price_ratio_at(inflation, when) == pytest.approx(1.1 * 1.2 * 1.3 ** t)


def test_price_ratio_at_is_continuous_across_new_year():
    inflation = {2022: 10.0, 2023: 20.0, 2024: 30.0}
    dec31 = convert.price_ratio_at(inflation, date(2023, 12, 31))
    jan1 = convert.price_ratio_at(inflation, date(2024, 1, 1))
    assert jan1 == pytest.approx(dec31, rel=1e-3)


def test_price_ratio_at_requires_current_year():
    assert convert.price_ratio_at({2022: 5.0}, date(2023, 3, 1)) is None


def test_reference_year_follows_latest_ipca_month(tmp_path, monkeypatch):
    import json
    from moneyvalue import build
    monkeypatch.setattr(build, "RAW", tmp_path)
    (tmp_path / "bcb.json").write_text(json.dumps({"ipca_monthly": [["2026-12-01", 0.5], ["2027-01-01", 0.4]]}))
    assert build.reference_year() == 2027


def test_passthrough_depends_on_welfare_type():
    from moneyvalue.config import PASSTHROUGH
    assert PASSTHROUGH["consumption"] < PASSTHROUGH["income"] == 1.0
