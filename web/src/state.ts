import type { ClassMode, CurrencyView, Lang } from "./types";

export type Tab = "compare" | "world" | "method";
export type SortKey = "median" | "rich" | "gini" | "you" | "name";

export interface State {
  lang: Lang;
  tab: Tab;
  mode: ClassMode;
  view: CurrencyView;
  income: number | null;
  members: number;
  selected: string[];
  sort: SortKey;
  region: string;
  includeModeled: boolean;
}

export const MAX_SELECTED = 6;
const DEFAULT_SELECTED = ["BRA", "USA", "PRT", "ARG", "DEU", "CHN"];

const defaults = (): State => ({
  lang: (navigator.language || "pt").toLowerCase().startsWith("pt") ? "pt" : "en",
  tab: "compare",
  mode: "percentile",
  view: "ppp",
  income: null,
  members: 1,
  selected: [...DEFAULT_SELECTED],
  sort: "median",
  region: "",
  includeModeled: false,
});

/** Read state from the URL hash so any view can be shared as a link. */
export function readState(valid: Set<string>): State {
  const s = defaults();
  const params = new URLSearchParams(location.hash.slice(1));
  const lang = params.get("l");
  if (lang === "pt" || lang === "en") s.lang = lang;
  const tab = params.get("t");
  if (tab === "compare" || tab === "world" || tab === "method") s.tab = tab;
  if (params.get("m") === "median") s.mode = "median";
  if (params.get("v") === "market") s.view = "market";
  const income = Number(params.get("r"));
  if (income > 0) s.income = income;
  const members = Number(params.get("n"));
  if (Number.isInteger(members) && members >= 1 && members <= 20) s.members = members;
  const countries = params.get("c");
  if (countries !== null) {
    s.selected = countries.split(",").filter((c) => valid.has(c)).slice(0, MAX_SELECTED);
  }
  const sort = params.get("s");
  if (sort === "median" || sort === "rich" || sort === "gini" || sort === "you" || sort === "name") s.sort = sort;
  s.region = params.get("g") ?? "";
  s.includeModeled = params.get("x") === "1";
  s.selected = s.selected.filter((c) => valid.has(c));
  return s;
}

export function writeState(s: State): void {
  const params = new URLSearchParams();
  params.set("l", s.lang);
  params.set("t", s.tab);
  params.set("c", s.selected.join(","));
  if (s.mode !== "percentile") params.set("m", s.mode);
  if (s.view !== "ppp") params.set("v", s.view);
  if (s.income) params.set("r", String(s.income));
  if (s.members !== 1) params.set("n", String(s.members));
  if (s.sort !== "median") params.set("s", s.sort);
  if (s.region) params.set("g", s.region);
  if (s.includeModeled) params.set("x", "1");
  history.replaceState(null, "", `#${params.toString()}`);
}
