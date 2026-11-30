// Distribution helpers on a quantile grid. Mirrors pipeline/moneyvalue/stats.py:
// log-linear interpolation between grid points, linear below the first point,
// Pareto tail above the last one (P99).

/** Share of the population (%) with welfare below x. */
export function cdf(x: number, p: number[], q: number[], alpha: number): number {
  if (x <= 0) return 0;
  const n = q.length;
  if (x < q[0]) return (p[0] * x) / q[0];
  if (x >= q[n - 1]) return 100 - (100 - p[n - 1]) * Math.pow(x / q[n - 1], -alpha);
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (q[mid] <= x) lo = mid;
    else hi = mid;
  }
  const t = (Math.log(x) - Math.log(q[lo])) / (Math.log(q[hi]) - Math.log(q[lo]));
  return p[lo] + t * (p[hi] - p[lo]);
}

/** Welfare threshold below which `share`% of the population lives. */
export function quantile(share: number, p: number[], q: number[], alpha: number): number {
  const n = p.length;
  if (share <= 0) return 0;
  if (share < p[0]) return (q[0] * share) / p[0];
  if (share >= p[n - 1]) {
    const capped = Math.min(share, 99.999);
    return q[n - 1] * Math.pow((100 - p[n - 1]) / (100 - capped), 1 / alpha);
  }
  for (let i = 0; i < n - 1; i++) {
    if (p[i] <= share && share < p[i + 1]) {
      const t = (share - p[i]) / (p[i + 1] - p[i]);
      return Math.exp(Math.log(q[i]) + t * (Math.log(q[i + 1]) - Math.log(q[i])));
    }
  }
  return q[n - 1];
}
