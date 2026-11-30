import { scaleLog } from "d3-scale";
import { ladder, position, q, type Ladder } from "../classes";
import { brl, brlCompact, className, flag, num, S, t } from "../i18n";
import { countryPicker } from "../picker";
import { MAX_SELECTED } from "../state";
import { escapeHtml } from "../tooltip";
import { CLASS_IDS, type ClassId, type Country } from "../types";
import type { Ctx } from "../main";

const GAP = 12;
const SVG_NS = "http://www.w3.org/2000/svg";

/** Columns that fit side by side: as many as stay readable, up to six. */
export function columnsFor(width: number): number {
  if (width < 600) return 2;
  return Math.max(2, Math.min(MAX_SELECTED, Math.floor((width + GAP) / (210 + GAP))));
}

interface Column {
  country: Country;
  ladder: Ladder | null;
}

export function renderCompare(root: HTMLElement, ctx: Ctx): void {
  const { state, byIso, data } = ctx;
  const grid = data.meta.grid;
  root.innerHTML = "";

  const bar = document.createElement("div");
  bar.className = "compare-bar";
  const pickerWrap = document.createElement("div");
  pickerWrap.style.minWidth = "260px";
  pickerWrap.style.flex = "0 1 320px";
  pickerWrap.appendChild(countryPicker(data.countries, new Set(state.selected), state.selected.length >= MAX_SELECTED,
    (iso) => ctx.update({ selected: [...state.selected, iso] })));
  bar.appendChild(pickerWrap);
  bar.appendChild(legend(state.income != null));
  root.appendChild(bar);

  const columns: Column[] = state.selected
    .map((iso) => byIso.get(iso))
    .filter((c): c is Country => !!c)
    .map((country) => ({ country, ladder: ladder(country, grid, state.mode, state.view, state.members) }));

  if (columns.length === 0) {
    const empty = document.createElement("p");
    empty.className = "lede";
    empty.textContent = t("searchCountry");
    root.appendChild(empty);
    return;
  }

  const scroller = document.createElement("div");
  scroller.className = "compare-scroller";
  const gridEl = document.createElement("div");
  gridEl.className = "compare-grid";
  scroller.appendChild(gridEl);
  root.appendChild(scroller);

  const cols = Math.min(columnsFor(root.clientWidth || window.innerWidth), Math.max(columns.length, 1));
  gridEl.style.setProperty("--cols", String(cols));
  const compact = (root.clientWidth || window.innerWidth) < 600;

  // One logarithmic scale shared by every column, so heights compare across countries.
  const scale = state.members;
  let lo = Infinity;
  let hi = 0;
  for (const col of columns) {
    if (!col.ladder) continue;
    lo = Math.min(lo, q(col.country, grid, 2) * col.ladder.factor * scale);
    hi = Math.max(hi, q(col.country, grid, 99.7) * col.ladder.factor * scale);
  }
  if (state.income && Number.isFinite(lo)) {
    lo = Math.min(lo, state.income / 1.3);
    hi = Math.max(hi, state.income * 1.3);
  }
  const height = compact ? 250 : 320;
  const y = scaleLog().domain([lo, hi]).range([height - 8, 10]).clamp(true);

  for (const col of columns) gridEl.appendChild(card(col, ctx, y, height, compact));

  if (columns.length > cols) {
    const hint = document.createElement("div");
    hint.className = "scroll-hint";
    hint.textContent = t("scrollMore", { n: columns.length - cols });
    root.appendChild(hint);
  }
}

function legend(withYou: boolean): HTMLElement {
  const el = document.createElement("div");
  el.className = "legend";
  el.innerHTML = CLASS_IDS.map((id) => `<span><i style="background:var(--c-${id})"></i>${escapeHtml(className(id))}</span>`).join("")
    + (withYou ? `<span class="you-key"><i></i>${escapeHtml(t("you"))}</span>` : "");
  return el;
}

function card(col: Column, ctx: Ctx, y: ReturnType<typeof scaleLog<number, number>>, height: number, compact: boolean): HTMLElement {
  const { country: c, ladder: l } = col;
  const { state, data } = ctx;
  const lang = state.lang;
  const strings = S();
  const el = document.createElement("article");
  el.className = compact ? "card compact" : "card";

  const badges: string[] = [];
  if (c.welfare_type) badges.push(`<span class="badge">${escapeHtml(c.welfare_type === "income" ? strings.income_type : strings.consumption_type)}</span>`);
  if (c.survey.name && c.survey.year) badges.push(`<span class="badge" title="${escapeHtml(strings.survey)}">${escapeHtml(c.survey.name)} ${c.survey.year}</span>`);
  if (c.modeled) badges.push(`<span class="badge warn" title="${escapeHtml(strings.modeled)}">${escapeHtml(strings.modeledShort)}</span>`);
  if (c.low_confidence === "old_survey") badges.push(`<span class="badge warn">${escapeHtml(t("oldSurvey", { y: c.survey.year ?? "" }))}</span>`);
  if (c.coverage === "urban") badges.push(`<span class="badge warn">${escapeHtml(strings.urban)}</span>`);
  if (c.iso3 === "BRA") badges.push(`<span class="badge">${escapeHtml(strings.pinned)}</span>`);

  const region = c.region ? strings.regions[c.region] ?? data.meta.regions[c.region] ?? "" : "";
  el.innerHTML = `
    <header>
      <div>
        <h3><span class="flag" aria-hidden="true">${flag(c.iso2)}</span>${escapeHtml(c.name[lang])}</h3>
        <div class="sub">${escapeHtml(region)}</div>
      </div>
      <button class="icon-btn" aria-label="${escapeHtml(t("remove"))} ${escapeHtml(c.name[lang])}" data-remove="${c.iso3}">×</button>
    </header>
    <div class="badges">${badges.join("")}</div>`;
  // Every card has the same seven rows (header, badges, chart, list, you, stats, notes).
  const slot = () => el.appendChild(document.createElement("div"));
  el.querySelector("[data-remove]")!.addEventListener("click", () =>
    ctx.update({ selected: state.selected.filter((s) => s !== c.iso3) }));

  if (!l) {
    const box = document.createElement("div");
    box.className = "unavailable";
    box.innerHTML = `<div><b>${escapeHtml(strings.marketUnavailable)}</b><br/>${escapeHtml(noteText(c.market_note))}</div>`;
    el.appendChild(box);
    for (let i = 0; i < 4; i++) slot();
    return el;
  }

  const pos = state.income ? position(c, data.meta.grid, state.mode, state.view, state.income, state.members) : null;
  el.appendChild(ladderSvg(c, l, ctx, y, height, compact, state.income));

  // Class list: the exact numbers behind the chart (and its accessible table view).
  const ranges = state.mode === "percentile" ? strings.pctRange : strings.medRange;
  const listWrap = document.createElement("div");
  listWrap.innerHTML = `<p class="list-caption">${escapeHtml(strings.listCaption)}</p>`;
  const list = document.createElement("ul");
  list.className = "class-list";
  list.innerHTML = CLASS_IDS.map((id) => {
    const empty = l.empty.has(id);
    const value = id === "very_low" ? `< ${brl(l.lower.low)}` : empty ? "—" : brl(l.lower[id]);
    const title = `${className(id)}: ${ranges[id]}${empty ? ` (${strings.classEmpty})` : ""}`;
    return `<li class="${pos?.classId === id ? "is-you" : ""}" title="${escapeHtml(title)}">
      <i style="background:var(--c-${id})"></i>
      <span class="name">${escapeHtml(className(id))}</span>
      <span class="v">${escapeHtml(value)}</span></li>`;
  }).join("");
  listWrap.appendChild(list);
  el.appendChild(listWrap);

  const you = slot();
  if (pos) {
    you.className = "you-box";
    const pct = pos.percentile >= 99.9 ? "> 99,9" : pos.percentile < 1 ? "< 1" : num(pos.percentile, 0);
    you.innerHTML = `${escapeHtml(t("youAre", { p: lang === "en" ? pct.replace(",", ".") : pct }))} · <b>${escapeHtml(t("youClass", { c: className(pos.classId).toLowerCase() }))}</b>
      <br/><span style="color:var(--text-2)">${escapeHtml(t("timesMedian", { x: num(pos.medianMultiple, pos.medianMultiple < 10 ? 1 : 0) }))}</span>`;
  }

  const stats = document.createElement("div");
  stats.className = "stats";
  const parts = [`${strings.median} <b>${brl(l.median)}</b>`];
  if (c.gini != null) parts.push(`${strings.gini} <b>${num(c.gini, 2)}</b>`);
  if (c.palma != null) parts.push(`${strings.palma} <b>${num(c.palma, 1)}</b>`);
  if (c.price_level_us != null) parts.push(`<span title="${escapeHtml(strings.priceLevel)}">${escapeHtml(strings.priceLevel)} <b>${num(c.price_level_us * 100, 0)}</b></span>`);
  stats.innerHTML = parts.map((p) => `<span>${p}</span>`).join("");
  el.appendChild(stats);

  const notes: string[] = [];
  if (c.modeled) notes.push(strings.modeled);
  if (c.low_confidence === "old_survey") notes.push(t("oldSurveyNote", { y: c.survey.year ?? "", r: data.meta.reference_year }));
  if (c.welfare_type === "consumption") notes.push(strings.consumptionNote);
  if (state.view === "market" && c.inflation_carried.length) notes.push(t("inflationCarried", { y: c.inflation_carried.join(", ") }));
  const notesEl = slot();
  for (const n of notes) {
    const note = document.createElement("div");
    note.className = "note";
    note.style.marginBottom = "6px";
    note.textContent = n;
    notesEl.appendChild(note);
  }
  return el;
}

export function noteText(code: string | null): string {
  if (!code) return "";
  const key = `note_${code}` as keyof ReturnType<typeof S>;
  const value = S()[key];
  return typeof value === "string" ? value : code;
}

function ladderSvg(c: Country, l: Ladder, ctx: Ctx, y: ReturnType<typeof scaleLog<number, number>>,
  height: number, compact: boolean, income: number | null): SVGSVGElement {
  const grid = ctx.data.meta.grid;
  const scale = ctx.state.members;
  const barW = compact ? 18 : 26;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "ladder");
  svg.setAttribute("height", String(height));
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `${c.name[ctx.state.lang]}: ${CLASS_IDS.map((id) => `${className(id)} ${brl(l.lower[id])}`).join(", ")}`);

  const add = (tag: string, attrs: Record<string, string | number>, text?: string) => {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text != null) node.textContent = text;
    svg.appendChild(node);
    return node;
  };

  // Decade gridlines (R$ 100, 1 mil, 10 mil...) for reading across columns.
  const [d0, d1] = y.domain();
  for (let v = Math.pow(10, Math.ceil(Math.log10(d0))); v <= d1; v *= 10) {
    add("line", { class: "grid", x1: 0, x2: "100%", y1: y(v), y2: y(v) });
  }

  // Class bands from the bottom of the distribution (P2) to the top (P99.7, Pareto tail).
  const bottom = q(c, grid, 2) * l.factor * scale;
  const top = q(c, grid, 99.7) * l.factor * scale;
  const bounds = [bottom, ...CLASS_IDS.slice(1).map((id) => l.lower[id]), top];
  CLASS_IDS.forEach((id, i) => {
    const y0 = y(bounds[i]);
    const y1 = y(bounds[i + 1]);
    const h = y0 - y1 - 2; // 2px surface gap between segments
    if (h <= 0.5) return;
    const rect = add("rect", { x: 0, y: y1 + 1, width: barW, height: h, rx: 3, fill: `var(--c-${id})` });
    const title = document.createElementNS(SVG_NS, "title");
    title.textContent = `${className(id)}: ${id === "very_low" ? `${t("upTo")} ${brl(l.lower.low)}` : `${t("from")} ${brl(l.lower[id])}`}`;
    rect.appendChild(title);
  });
  // Median tick across the bar.
  add("line", { class: "median-tick", x1: 0, x2: barW, y1: y(l.median), y2: y(l.median) });

  // Direct labels at each class boundary, nudged apart when they collide.
  type Label = { y: number; text: string; cls: string };
  const labels: Label[] = CLASS_IDS.slice(1).filter((id) => !l.empty.has(id))
    .map((id) => ({ y: y(l.lower[id]), text: brlCompact(l.lower[id]), cls: "val" }));
  labels.push({ y: y(l.median), text: `${compact ? "Md" : S().median} ${brlCompact(l.median)}`, cls: "" });
  if (income) {
    const yy = y(income);
    add("line", { class: "you-line", x1: 0, x2: "100%", y1: yy, y2: yy });
    add("text", { x: "100%", y: yy - 4, "text-anchor": "end", class: "you-label" }, t("you"));
  }
  dodge(labels, 13, 6, height - 4);
  for (const lab of labels) {
    add("text", { x: barW + 6, y: lab.y + 4, class: lab.cls }, lab.text);
  }
  return svg;
}

/** Spread labels vertically so none sit closer than `gap` pixels. */
function dodge(labels: { y: number }[], gap: number, min: number, max: number): void {
  labels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) {
    if (labels[i].y - labels[i - 1].y < gap) labels[i].y = labels[i - 1].y + gap;
  }
  const overflow = labels.length ? labels[labels.length - 1].y - max : 0;
  if (overflow > 0) {
    labels[labels.length - 1].y -= overflow;
    for (let i = labels.length - 2; i >= 0; i--) {
      if (labels[i + 1].y - labels[i].y < gap) labels[i].y = labels[i + 1].y - gap;
    }
  }
  if (labels.length && labels[0].y < min) {
    const shift = min - labels[0].y;
    for (const l of labels) l.y += shift;
  }
}

export type { ClassId };
