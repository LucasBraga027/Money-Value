import { cdf, quantile } from "./distribution";
import { CLASS_IDS, type ClassId, type ClassMode, type Country, type CurrencyView } from "./types";

export interface Ladder {
  /** Lower bound of each class, in reais per month for the chosen household size. */
  lower: Record<ClassId, number>;
  /** Classes that hold nobody in this country (median mode, very equal countries). */
  empty: Set<ClassId>;
  median: number;
  factor: number;
}

export const PERCENTILE_CUTS: Record<ClassId, number> = {
  very_low: 0, low: 10, middle: 30, high: 70, very_high: 90, rich: 99,
};

export const MEDIAN_MULTIPLES: Record<Exclude<ClassId, "rich">, number> = {
  very_low: 0, low: 0.5, middle: 0.75, high: 2, very_high: 3,
};

export function conversionFactor(c: Country, view: CurrencyView): number | null {
  return view === "ppp" ? c.conv.ppp : c.conv.market;
}

/** Threshold (2021 PPP $/day) at a population share. */
export function q(c: Country, grid: number[], share: number): number {
  return quantile(share, grid, c.q, c.alpha);
}

/**
 * Class boundaries for one country, in reais per month for a household of
 * `members` people (PIP welfare is per capita, so the household threshold is
 * the per-person threshold times the number of members).
 */
export function ladder(c: Country, grid: number[], mode: ClassMode, view: CurrencyView, members: number): Ladder | null {
  const factor = conversionFactor(c, view);
  if (factor == null) return null;
  const scale = factor * members;
  const median = q(c, grid, 50);
  const rich = q(c, grid, 99);
  const lower = {} as Record<ClassId, number>;
  const empty = new Set<ClassId>();
  if (mode === "percentile") {
    for (const id of CLASS_IDS) lower[id] = q(c, grid, PERCENTILE_CUTS[id]) * scale;
  } else {
    for (const id of CLASS_IDS) {
      if (id === "rich") lower.rich = rich * scale;
      else lower[id] = MEDIAN_MULTIPLES[id] * median * scale;
    }
    // Anyone above P99 is rich; if 3x the median is above P99 the class
    // "very high" is empty and its bound collapses onto the rich threshold.
    if (lower.very_high >= lower.rich) {
      empty.add("very_high");
      lower.very_high = lower.rich;
    }
  }
  return { lower, empty, median: median * scale, factor };
}

export interface Position {
  percentile: number;
  classId: ClassId;
  /** Income as a multiple of the national median. */
  medianMultiple: number;
}

/** Where a household income (reais per month) falls in a country's distribution. */
export function position(c: Country, grid: number[], mode: ClassMode, view: CurrencyView,
  householdIncome: number, members: number): Position | null {
  const factor = conversionFactor(c, view);
  if (factor == null || !(householdIncome > 0)) return null;
  const perCapitaPpp = householdIncome / members / factor;
  const percentile = cdf(perCapitaPpp, grid, c.q, c.alpha);
  const median = q(c, grid, 50);
  const medianMultiple = perCapitaPpp / median;
  return { percentile, classId: classify(percentile, medianMultiple, mode), medianMultiple };
}

export function classify(percentile: number, medianMultiple: number, mode: ClassMode): ClassId {
  if (percentile >= 99) return "rich";
  if (mode === "percentile") {
    for (let i = CLASS_IDS.length - 1; i >= 0; i--) {
      if (percentile >= PERCENTILE_CUTS[CLASS_IDS[i]]) return CLASS_IDS[i];
    }
    return "very_low";
  }
  const order: Exclude<ClassId, "rich">[] = ["very_high", "high", "middle", "low"];
  for (const id of order) if (medianMultiple >= MEDIAN_MULTIPLES[id]) return id;
  return "very_low";
}
