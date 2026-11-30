import { geoEqualEarth, geoPath } from "d3-geo";
import { scaleLog, scaleQuantile } from "d3-scale";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import worldTopo from "world-atlas/countries-110m.json";
import { ladder, position, type Ladder, type Position } from "../classes";
import { brl, brlCompact, className, flag, num, S, t } from "../i18n";
import { MAX_SELECTED, type SortKey } from "../state";
import { escapeHtml, hideTooltip, showTooltip } from "../tooltip";
import { CLASS_IDS, type Country } from "../types";
import type { Ctx } from "../main";
import { noteText } from "./compare";

const SVG_NS = "http://www.w3.org/2000/svg";

interface Row {
  c: Country;
  l: Ladder | null;
  pos: Position | null;
}

export function renderWorld(root: HTMLElement, ctx: Ctx): void {
  const { state, data } = ctx;
  const strings = S();
  const grid = data.meta.grid;
  root.innerHTML = "";

  const allRows: Row[] = data.countries.map((c) => ({
    c,
    l: ladder(c, grid, state.mode, state.view, state.members),
    pos: state.income ? position(c, grid, state.mode, state.view, state.income, state.members) : null,
  }));

  // Map --------------------------------------------------------------------
  const mapPanel = document.createElement("section");
  mapPanel.className = "panel map";
  root.appendChild(mapPanel);
  renderMap(mapPanel, allRows, ctx);

  // Tools ------------------------------------------------------------------
  const tools = document.createElement("div");
  tools.className = "world-tools";
  const regionCodes = Object.keys(data.meta.regions).sort((a, b) =>
    (strings.regions[a] ?? a).localeCompare(strings.regions[b] ?? b, state.lang));
  tools.innerHTML = `
    <label class="field"><span>${escapeHtml(strings.sortBy)}</span>
      <select data-k="sort">
        ${(["median", "rich", "gini", "you", "name"] as SortKey[]).filter((k) => k !== "you" || state.income)
          .map((k) => `<option value="${k}" ${state.sort === k ? "selected" : ""}>${escapeHtml(strings[sortLabel(k)])}</option>`).join("")}
      </select></label>
    <label class="field"><span>${escapeHtml(strings.region)}</span>
      <select data-k="region"><option value="">${escapeHtml(strings.allRegions)}</option>
        ${regionCodes.map((r) => `<option value="${r}" ${state.region === r ? "selected" : ""}>${escapeHtml(strings.regions[r] ?? data.meta.regions[r])}</option>`).join("")}
      </select></label>
    <label class="field"><span>${escapeHtml(strings.searchCountry)}</span><input type="search" data-k="q" placeholder="${escapeHtml(strings.searchCountry)}"/></label>
    <label class="check"><input type="checkbox" data-k="modeled" ${state.includeModeled ? "checked" : ""}/> ${escapeHtml(strings.includeModeled)}</label>`;
  root.appendChild(tools);
  tools.querySelector<HTMLSelectElement>('[data-k="sort"]')!.addEventListener("change", (e) =>
    ctx.update({ sort: (e.target as HTMLSelectElement).value as SortKey }));
  tools.querySelector<HTMLSelectElement>('[data-k="region"]')!.addEventListener("change", (e) =>
    ctx.update({ region: (e.target as HTMLSelectElement).value }));
  tools.querySelector<HTMLInputElement>('[data-k="modeled"]')!.addEventListener("change", (e) =>
    ctx.update({ includeModeled: (e.target as HTMLInputElement).checked }));

  // Dot plot ---------------------------------------------------------------
  const panel = document.createElement("section");
  panel.className = "panel";
  panel.innerHTML = `<h2>${escapeHtml(strings.classes)} · ${escapeHtml(state.view === "ppp" ? strings.viewPpp : strings.viewMarket)}</h2>
    <p class="hint">${escapeHtml(strings.dotLegend)}. ${escapeHtml(strings.clickToCompare)}.</p>`;
  const legendEl = document.createElement("div");
  legendEl.className = "legend";
  legendEl.style.marginBottom = "8px";
  const povertyValues = povertyLines(ctx);
  legendEl.innerHTML = CLASS_IDS.slice(1).map((id) => `<span><i style="background:var(--c-${id})"></i>${escapeHtml(className(id))}</span>`).join("")
    + (state.income ? `<span class="you-key"><i></i>${escapeHtml(t("you"))}</span>` : "")
    + (povertyValues.length ? `<span class="pov-key"><i></i>${escapeHtml(t("povertyLines"))}: ${povertyValues.map((v) => escapeHtml(brl(v))).join(" · ")}</span>` : "");
  panel.appendChild(legendEl);
  const count = document.createElement("p");
  count.className = "hint";
  panel.appendChild(count);
  const body = document.createElement("div");
  panel.appendChild(body);
  root.appendChild(panel);

  const searchInput = tools.querySelector<HTMLInputElement>('[data-k="q"]')!;
  const draw = () => {
    const term = searchInput.value.trim().toLowerCase();
    const rows = allRows
      .filter((r) => r.l)
      .filter((r) => state.includeModeled || !r.c.low_confidence)
      .filter((r) => !state.region || r.c.region === state.region)
      .filter((r) => !term || r.c.name.pt.toLowerCase().includes(term) || r.c.name.en.toLowerCase().includes(term))
      .sort(sorter(state.sort, state.lang));
    count.textContent = t("countriesShown", { n: rows.length });
    drawDots(body, rows, ctx);
  };
  searchInput.addEventListener("input", draw);
  draw();
}

function sortLabel(k: SortKey) {
  return ({ median: "sortMedian", rich: "sortRich", gini: "sortGini", you: "sortYou", name: "sortName" } as const)[k];
}

function sorter(key: SortKey, lang: "pt" | "en") {
  return (a: Row, b: Row): number => {
    switch (key) {
      case "rich": return b.l!.lower.rich - a.l!.lower.rich;
      case "gini": return (b.c.gini ?? -1) - (a.c.gini ?? -1);
      case "you": return (a.pos?.percentile ?? 101) - (b.pos?.percentile ?? 101);
      case "name": return a.c.name[lang].localeCompare(b.c.name[lang], lang);
      default: return b.l!.median - a.l!.median;
    }
  };
}

/** World Bank poverty lines in reais for the chosen household (PPP view only:
 * they are defined in PPP dollars, so their market-rate value differs by country). */
function povertyLines(ctx: Ctx): number[] {
  if (ctx.state.view !== "ppp") return [];
  const factor = ctx.data.countries[0]?.conv.ppp ?? 0;
  return ctx.data.meta.poverty_lines.map((p) => p.usd_ppp_day * factor * ctx.state.members);
}

function drawDots(body: HTMLElement, rows: Row[], ctx: Ctx): void {
  const { state } = ctx;
  body.innerHTML = "";
  if (!rows.length) return;
  const labelW = window.innerWidth < 640 ? 110 : 170;
  const width = Math.max(120, body.clientWidth - labelW - 12);
  let lo = Infinity;
  let hi = 0;
  for (const r of rows) {
    lo = Math.min(lo, r.l!.lower.low);
    hi = Math.max(hi, r.l!.lower.rich);
  }
  if (state.income) { lo = Math.min(lo, state.income / 1.2); hi = Math.max(hi, state.income * 1.2); }
  const x = scaleLog().domain([lo / 1.15, hi * 1.15]).range([6, width - 6]);

  const head = document.createElement("div");
  head.className = "dot-head";
  head.innerHTML = `<div></div>`;
  const axis = document.createElementNS(SVG_NS, "svg");
  axis.setAttribute("height", "28");
  const ticks = x.ticks(6).filter((v) => /^[125]/.test(String(v)));
  const thin = ticks.length > 8 ? ticks.filter((v) => /^1/.test(String(v))) : ticks;
  axis.innerHTML = thin.map((v) => `<text x="${x(v)}" y="18" text-anchor="middle">${escapeHtml(brlCompact(v))}</text>`).join("");
  head.appendChild(axis);
  body.appendChild(head);

  const [d0, d1] = x.domain();
  const povertyMarks = povertyLines(ctx).filter((v) => v > d0 && v < d1)
    .map((v) => `<line x1="${x(v).toFixed(1)}" x2="${x(v).toFixed(1)}" y1="0" y2="24" stroke="var(--text-3)" stroke-dasharray="2 3"/>`).join("");

  const list = document.createElement("div");
  list.className = "dot-body";
  const selected = new Set(state.selected);
  const html: string[] = [];
  for (const r of rows) {
    const l = r.l!;
    const lang = state.lang;
    const dots = CLASS_IDS.slice(1).filter((id) => !l.empty.has(id))
      .map((id) => `<circle cx="${x(l.lower[id]).toFixed(1)}" cy="12" r="4.5" fill="var(--c-${id})"/>`).join("");
    const mx = x(l.median);
    html.push(`<div class="dot-row ${selected.has(r.c.iso3) ? "is-selected" : ""}" data-iso="${r.c.iso3}" role="button" tabindex="0">
      <div class="label">${flag(r.c.iso2)} ${escapeHtml(r.c.name[lang])}${r.c.low_confidence ? ` <small>(${escapeHtml(S().lowConfShort)})</small>` : ""}</div>
      <svg height="24" aria-hidden="true">
        ${thin.map((v) => `<line x1="${x(v)}" x2="${x(v)}" y1="0" y2="24" stroke="var(--grid)"/>`).join("")}
        ${povertyMarks}
        <line class="range" x1="${x(l.lower.low).toFixed(1)}" x2="${x(l.lower.rich).toFixed(1)}" y1="12" y2="12"/>
        ${dots}
        <path d="M${mx.toFixed(1)},6 l5,6 l-5,6 l-5,-6z" fill="var(--text)" stroke="var(--surface)" stroke-width="1.5"/>
      </svg></div>`);
  }
  list.innerHTML = html.join("");
  if (state.income) {
    const you = document.createElement("div");
    you.className = "dot-you";
    you.style.left = `${labelW + x(state.income)}px`;
    list.appendChild(you);
  }
  body.appendChild(list);

  const byIso = new Map(rows.map((r) => [r.c.iso3, r]));
  list.addEventListener("mousemove", (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>(".dot-row");
    if (!row) return hideTooltip();
    showTooltip(tooltipHtml(byIso.get(row.dataset.iso!)!, ctx), e);
  });
  list.addEventListener("mouseleave", hideTooltip);
  const toggle = (iso: string) => {
    if (selected.has(iso)) return ctx.update({ selected: state.selected.filter((s) => s !== iso) });
    if (state.selected.length >= MAX_SELECTED) return;
    ctx.update({ selected: [...state.selected, iso] });
  };
  list.addEventListener("click", (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>(".dot-row");
    if (row) toggle(row.dataset.iso!);
  });
  list.addEventListener("keydown", (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>(".dot-row");
    if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggle(row.dataset.iso!); }
  });
}

function tooltipHtml(r: Row, ctx: Ctx): string {
  const strings = S();
  const lang = ctx.state.lang;
  const l = r.l;
  let rows = "";
  if (l) {
    rows = [...CLASS_IDS].reverse().filter((id) => id !== "very_low" && !l.empty.has(id))
      .map((id) => `<tr><td><i style="background:var(--c-${id})"></i>${escapeHtml(className(id))}</td><td>${escapeHtml(brl(l.lower[id]))}</td></tr>`).join("");
    rows += `<tr><td>${escapeHtml(strings.median)}</td><td>${escapeHtml(brl(l.median))}</td></tr>`;
  } else {
    rows = `<tr><td colspan="2">${escapeHtml(strings.marketUnavailable)}: ${escapeHtml(noteText(r.c.market_note))}</td></tr>`;
  }
  const extra: string[] = [];
  if (r.pos) extra.push(`${escapeHtml(t("youAre", { p: num(Math.min(r.pos.percentile, 99.9), 0) }))} · <b>${escapeHtml(className(r.pos.classId))}</b>`);
  if (r.c.gini != null) extra.push(`${strings.gini} ${num(r.c.gini, 2)} · ${escapeHtml(r.c.welfare_type === "income" ? strings.income_type : strings.consumption_type)}${r.c.survey.year ? ` · ${r.c.survey.year}` : ""}`);
  if (r.c.modeled) extra.push(escapeHtml(strings.modeled));
  if (r.c.low_confidence === "old_survey") extra.push(escapeHtml(t("oldSurveyNote", { y: r.c.survey.year ?? "", r: ctx.data.meta.reference_year })));
  return `<h4>${flag(r.c.iso2)} ${escapeHtml(r.c.name[lang])}</h4><table>${rows}</table>${extra.map((e) => `<div style="margin-top:6px;color:var(--text-2)">${e}</div>`).join("")}`;
}

// ---------------------------------------------------------------------------

type CountryFeature = GeoJSON.Feature<GeoJSON.Geometry, { name: string }> & { id?: string | number };
let features: CountryFeature[] | null = null;

function mapFeatures(): CountryFeature[] {
  if (!features) {
    const topo = worldTopo as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
    const fc = feature(topo, topo.objects.countries) as GeoJSON.FeatureCollection<GeoJSON.Geometry, { name: string }>;
    features = (fc.features as CountryFeature[]).filter((f) => f.properties.name !== "Antarctica");
  }
  return features;
}

function renderMap(panel: HTMLElement, rows: Row[], ctx: Ctx): void {
  const { state } = ctx;
  const strings = S();
  const withYou = state.income != null;
  panel.innerHTML = `<h2>${escapeHtml(withYou ? strings.mapTitleYou : strings.mapTitleMedian)}</h2>
    <p class="hint">${escapeHtml(withYou ? `${state.view === "ppp" ? strings.viewPpp : strings.viewMarket}` : strings.mapHintYou)}</p>`;

  const byNum = new Map<string, Row>();
  for (const r of rows) if (r.c.num) byNum.set(r.c.num, r);
  const visible = rows.filter((r) => r.l && (state.includeModeled || !r.c.low_confidence));
  const allowed = new Set(visible.map((r) => r.c.iso3));

  const medians = visible.map((r) => r.l!.median);
  const quant = scaleQuantile<string>().domain(medians).range(["--s1", "--s2", "--s3", "--s4", "--s5", "--s6"]);

  const color = (r: Row | undefined): string => {
    if (!r || !r.l || !allowed.has(r.c.iso3)) return "var(--no-data)";
    if (withYou) return r.pos ? `var(--c-${r.pos.classId})` : "var(--no-data)";
    return `var(${quant(r.l.median)})`;
  };

  const width = 960;
  const height = 470;
  const projection = geoEqualEarth().fitExtent([[4, 4], [width - 4, height - 4]], { type: "Sphere" });
  const path = geoPath(projection);
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", withYou ? strings.mapTitleYou : strings.mapTitleMedian);
  svg.innerHTML = `<path class="sphere" d="${path({ type: "Sphere" })}"/>` + mapFeatures().map((f) => {
    const r = byNum.get(String(f.id).padStart(3, "0"));
    return `<path class="country" d="${path(f) ?? ""}" fill="${color(r)}" data-iso="${r?.c.iso3 ?? ""}" data-name="${escapeHtml(f.properties.name)}"/>`;
  }).join("");
  panel.appendChild(svg);

  const legendEl = document.createElement("div");
  legendEl.className = "map-legend";
  if (withYou) {
    legendEl.innerHTML = CLASS_IDS.map((id) => `<span><i style="background:var(--c-${id})"></i>${escapeHtml(className(id))}</span>`).join("");
  } else {
    const q = quant.quantiles();
    const edges = [Math.min(...medians), ...q, Math.max(...medians)];
    legendEl.innerHTML = quant.range().map((v, i) =>
      `<span><i style="background:var(${v})"></i>${escapeHtml(brlCompact(edges[i]))}–${escapeHtml(brlCompact(edges[i + 1]))}</span>`).join("");
  }
  legendEl.innerHTML += `<span><i style="background:var(--no-data)"></i>${escapeHtml(strings.noData)}</span>`;
  panel.appendChild(legendEl);

  const byIso = new Map(rows.map((r) => [r.c.iso3, r]));
  svg.addEventListener("mousemove", (e) => {
    const target = e.target as SVGPathElement;
    const iso = target.dataset?.iso;
    if (target.classList?.contains("country")) {
      const r = iso ? byIso.get(iso) : undefined;
      showTooltip(r ? tooltipHtml(r, ctx) : `<h4>${escapeHtml(target.dataset.name ?? "")}</h4>${escapeHtml(strings.noData)}`, e);
    } else hideTooltip();
  });
  svg.addEventListener("mouseleave", hideTooltip);
  svg.addEventListener("click", (e) => {
    const iso = (e.target as SVGPathElement).dataset?.iso;
    if (!iso || state.selected.includes(iso) || state.selected.length >= MAX_SELECTED) return;
    ctx.update({ selected: [...state.selected, iso], tab: "compare" });
  });
}
