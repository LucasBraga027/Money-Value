import { describe, expect, it } from "vitest";
import { classify, ladder, position } from "./classes";
import { cdf, quantile } from "./distribution";
import type { Country } from "./types";

const GRID = [1, 2, 3, 4, 5, 7.5, 10, 12.5, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 87.5, 90, 92.5, 95, 96, 97, 98, 99];

// Exact Pareto quantiles, Q(p) = (1 - p)^(-1/alpha), used in the Python tests too.
const paretoQ = (alpha: number) => GRID.map((p) => Math.pow(1 - p / 100, -1 / alpha));

function country(q: number[], alpha: number, conv = 10): Country {
  return {
    iso3: "TST", iso2: null, num: null, name: { pt: "Teste", en: "Test" }, region: null,
    welfare_type: "income", coverage: "national", estimate_type: null, modeled: false, low_confidence: null, distribution_type: null,
    survey: { year: null, name: null, welfare_type: null }, population_m: null, gini: null,
    palma: null, top10_share: null, bottom40_share: null, mean_to_median: null, p90_p10: 1,
    alpha, growth: { factor: 1, from: 2026, to: 2026, missing_years: [] }, q,
    median_class_shares: [], ppp_2021: null, ppp_source: null, inflation_carried: [],
    price_level_us_imf_gdp: null, conv: { ppp: conv, market: null },
    price_level_us: null, currency: null, market_note: null,
  };
}

describe("distribution", () => {
  const alpha = 2.5;
  const q = paretoQ(alpha);

  it("cdf returns the grid share at each grid point", () => {
    GRID.forEach((p, i) => expect(cdf(q[i], GRID, q, alpha)).toBeCloseTo(p, 9));
  });

  it("quantile inverts cdf, including in the Pareto tail", () => {
    for (const share of [0.5, 12, 50, 93.3, 99.5, 99.9]) {
      expect(cdf(quantile(share, GRID, q, alpha), GRID, q, alpha)).toBeCloseTo(share, 9);
    }
  });

  it("Pareto tail is exact for Pareto data", () => {
    expect(quantile(99.9, GRID, q, alpha)).toBeCloseTo(Math.pow(0.001, -1 / alpha), 9);
  });
});

describe("classes", () => {
  const alpha = 2.5;
  const c = country(paretoQ(alpha), alpha);

  it("percentile ladder uses the grid quantiles and scales with household size", () => {
    const one = ladder(c, GRID, "percentile", "ppp", 1)!;
    const three = ladder(c, GRID, "percentile", "ppp", 3)!;
    expect(one.lower.rich).toBeCloseTo(c.q[GRID.indexOf(99)] * 10, 9);
    expect(three.lower.middle).toBeCloseTo(one.lower.middle * 3, 9);
  });

  it("market view is unavailable when the country has no market factor", () => {
    expect(ladder(c, GRID, "percentile", "market", 1)).toBeNull();
  });

  it("median ladder uses OECD multiples of the median", () => {
    const l = ladder(c, GRID, "median", "ppp", 1)!;
    expect(l.lower.middle).toBeCloseTo(0.75 * l.median, 9);
    expect(l.lower.very_high).toBeCloseTo(3 * l.median, 9);
  });

  it("position finds the percentile of a household income", () => {
    const income = c.q[GRID.indexOf(90)] * 10 * 4; // household of 4 at P90 per capita
    const pos = position(c, GRID, "percentile", "ppp", income, 4)!;
    expect(pos.percentile).toBeCloseTo(90, 6);
    expect(pos.classId).toBe("very_high");
  });

  it("classify follows both definitions and keeps the top 1% as rich", () => {
    expect(classify(50, 1, "percentile")).toBe("middle");
    expect(classify(9.9, 0.4, "percentile")).toBe("very_low");
    expect(classify(80, 2.2, "median")).toBe("high");
    expect(classify(99.2, 2.5, "median")).toBe("rich");
    expect(classify(40, 0.6, "median")).toBe("low");
  });
});
