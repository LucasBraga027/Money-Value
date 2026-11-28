import "./style.css";
import { dateLabel, monthLabel, num, S, setLang, t, vintageLabel } from "./i18n";
import { readState, writeState, type State } from "./state";
import { escapeHtml, hideTooltip } from "./tooltip";
import type { Country, Dataset } from "./types";
import { renderCompare } from "./views/compare";
import { renderMethod } from "./views/method";
import { renderWorld } from "./views/world";

const REPO_URL = "https://github.com/LucasBraga027/Money-Value";

export interface Ctx {
  data: Dataset;
  byIso: Map<string, Country>;
  state: State;
  update: (patch: Partial<State>) => void;
}

async function boot(): Promise<void> {
  const app = document.getElementById("app")!;
  const response = await fetch(`${import.meta.env.BASE_URL}data/countries.json`);
  const data = (await response.json()) as Dataset;
  data.countries.sort((a, b) => a.iso3.localeCompare(b.iso3));
  const byIso = new Map(data.countries.map((c) => [c.iso3, c]));
  const ctx: Ctx = { data, byIso, state: readState(new Set(byIso.keys())), update };
  setLang(ctx.state.lang);
  applyTheme(loadTheme());

  app.innerHTML = `
    <div class="wrap top"><div class="top-row">
      <div class="brand"><span class="brand-mark" aria-hidden="true">R$</span><span data-t="title"></span></div>
      <div class="top-actions">
        <button class="ghost-btn" data-action="share"></button>
        <button class="ghost-btn" data-action="theme" aria-label="Theme"><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="currentColor"/></svg></button>
        <button class="ghost-btn" data-action="lang"></button>
        <a class="ghost-btn" href="${REPO_URL}" target="_blank" rel="noopener">GitHub</a>
      </div></div>
      <h1 data-t="tagline"></h1>
      <p class="lede" data-slot="lede"></p>
    </div>
    <div class="controls"><div class="wrap">
      <div class="controls-row">
        <label class="field grow"><span data-t="income"></span>
          <span class="money-input"><b>R$</b><input data-k="income" inputmode="numeric" autocomplete="off"/></span></label>
        <div class="field"><span data-t="members"></span>
          <span class="stepper"><button data-step="-1" aria-label="−">−</button><input data-k="members" type="number" min="1" max="20"/><button data-step="1" aria-label="+">+</button></span></div>
        <div class="field"><span data-t="mode"></span>
          <span class="seg" data-seg="mode"><button data-v="percentile" data-t="modePercentile"></button><button data-v="median" data-t="modeMedian"></button></span></div>
        <div class="field"><span data-t="view"></span>
          <span class="seg" data-seg="view"><button data-v="ppp" data-t="viewPpp"></button><button data-v="market" data-t="viewMarket"></button></span></div>
      </div>
      <div class="controls-note" data-slot="note"></div>
    </div></div>
    <main class="wrap">
      <nav class="tabs" role="tablist">
        <button role="tab" data-tab="compare" data-t="tabCompare"></button>
        <button role="tab" data-tab="world" data-t="tabWorld"></button>
        <button role="tab" data-tab="method" data-t="tabMethod"></button>
      </nav>
      <section data-slot="view" role="tabpanel"></section>
      <footer class="site" data-slot="footer"></footer>
    </main>`;

  const incomeInput = app.querySelector<HTMLInputElement>('[data-k="income"]')!;
  const membersInput = app.querySelector<HTMLInputElement>('[data-k="members"]')!;
  const viewSlot = app.querySelector<HTMLElement>('[data-slot="view"]')!;
  const controls = app.querySelector<HTMLElement>(".controls")!;

  function update(patch: Partial<State>): void {
    const langChanged = patch.lang && patch.lang !== ctx.state.lang;
    ctx.state = { ...ctx.state, ...patch };
    if (langChanged) setLang(ctx.state.lang);
    writeState(ctx.state);
    render(Boolean(langChanged));
  }

  function renderChrome(): void {
    app.querySelectorAll<HTMLElement>("[data-t]").forEach((el) => {
      el.textContent = t(el.dataset.t as keyof ReturnType<typeof S>);
    });
    app.querySelector<HTMLElement>('[data-slot="lede"]')!.textContent =
      t("lede", { n: data.countries.length, month: monthLabel(data.meta.price_month) });
    app.querySelector<HTMLElement>('[data-action="lang"]')!.textContent = S().langSwitch;
    app.querySelector<HTMLElement>('[data-action="share"]')!.textContent = S().shareLink;
    incomeInput.placeholder = S().incomePlaceholder;
    renderFooter();
  }

  function renderControls(): void {
    const s = ctx.state;
    if (document.activeElement !== incomeInput) incomeInput.value = s.income ? num(s.income) : "";
    membersInput.value = String(s.members);
    app.querySelectorAll<HTMLElement>("[data-seg]").forEach((seg) => {
      const key = seg.dataset.seg as "mode" | "view";
      seg.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === s[key])));
    });
    app.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === s.tab)));
    const per = s.members === 1 ? S().perPerson : t("perHousehold", { n: s.members });
    const note = s.income
      ? `${num(s.income / s.members)} R$ ${S().perPerson} · `
      : "";
    app.querySelector<HTMLElement>('[data-slot="note"]')!.textContent =
      `${note}${s.view === "ppp" ? S().viewPpp : S().viewMarket} · R$${S().perMonth} ${per} · ${monthLabel(data.meta.price_month)}`;
  }

  function renderView(): void {
    hideTooltip();
    document.documentElement.style.setProperty("--controls-h", `${controls.offsetHeight}px`);
    const s = ctx.state.tab;
    if (s === "compare") renderCompare(viewSlot, ctx);
    else if (s === "world") renderWorld(viewSlot, ctx);
    else renderMethod(viewSlot, ctx);
  }

  function renderFooter(): void {
    const m = data.meta;
    const strings = S();
    app.querySelector<HTMLElement>('[data-slot="footer"]')!.innerHTML = `
      <div>${escapeHtml(t("updated", { d: dateLabel(m.generated_at) }))}</div>
      <b>${escapeHtml(strings.sources)}</b>
      <ul>
        <li>${escapeHtml(t("footerPip", { v: m.sources.pip_version.slice(0, 8), y: m.sources.pip_lineup_year }))}</li>
        <li>${escapeHtml(t("footerImf", { v: vintageLabel(m.sources.weo_vintage) }))}</li>
        <li>${escapeHtml(t("footerBcb", { m: monthLabel(m.sources.ipca_latest), d: dateLabel(m.brazil.ptax_date) }))}</li>
        <li>${escapeHtml(t("footerFx", { d: dateLabel(m.sources.fx_date) }))}</li>
      </ul>
      <a href="${REPO_URL}" target="_blank" rel="noopener">${escapeHtml(strings.code)}</a>`;
  }

  function render(chrome = false): void {
    if (chrome) renderChrome();
    renderControls();
    renderView();
  }

  // Events -----------------------------------------------------------------
  let incomeTimer: number | undefined;
  incomeInput.addEventListener("input", () => {
    window.clearTimeout(incomeTimer);
    incomeTimer = window.setTimeout(() => {
      const digits = incomeInput.value.replace(/\D/g, "");
      const value = digits ? Number(digits) : null;
      update({ income: value && value > 0 ? value : null, sort: !value && ctx.state.sort === "you" ? "median" : ctx.state.sort });
    }, 250);
  });
  incomeInput.addEventListener("blur", renderControls);
  membersInput.addEventListener("change", () => {
    const n = Math.round(Number(membersInput.value));
    update({ members: Number.isFinite(n) ? Math.min(20, Math.max(1, n)) : 1 });
  });
  app.querySelectorAll<HTMLButtonElement>("[data-step]").forEach((b) => b.addEventListener("click", () => {
    update({ members: Math.min(20, Math.max(1, ctx.state.members + Number(b.dataset.step))) });
  }));
  app.querySelectorAll<HTMLElement>("[data-seg]").forEach((seg) => seg.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
    if (b) update({ [seg.dataset.seg as string]: b.dataset.v } as Partial<State>);
  }));
  app.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => b.addEventListener("click", () =>
    update({ tab: b.dataset.tab as State["tab"] })));
  app.querySelector('[data-action="lang"]')!.addEventListener("click", () =>
    update({ lang: ctx.state.lang === "pt" ? "en" : "pt" }));
  app.querySelector('[data-action="theme"]')!.addEventListener("click", () => {
    const next = nextTheme(loadTheme());
    saveTheme(next);
    applyTheme(next);
  });
  app.querySelector('[data-action="share"]')!.addEventListener("click", async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    try {
      await navigator.clipboard.writeText(location.href);
      btn.textContent = S().copied;
      setTimeout(() => (btn.textContent = S().shareLink), 1500);
    } catch { /* clipboard unavailable: the URL bar already holds the link */ }
  });
  let resizeTimer: number | undefined;
  let lastWidth = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(renderView, 150);
  });

  render(true);
}

type Theme = "auto" | "light" | "dark";
function loadTheme(): Theme {
  try {
    const v = localStorage.getItem("mv-theme");
    return v === "light" || v === "dark" ? v : "auto";
  } catch { return "auto"; }
}
function saveTheme(theme: Theme): void {
  try { localStorage.setItem("mv-theme", theme); } catch { /* storage blocked */ }
}
function nextTheme(theme: Theme): Theme {
  const dark = theme === "dark" || (theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  return dark ? "light" : "dark";
}
function applyTheme(theme: Theme): void {
  if (theme === "auto") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", theme);
}

boot().catch((err) => {
  document.getElementById("app")!.innerHTML = `<div class="wrap"><p>Erro ao carregar os dados / Failed to load data.</p><pre>${String(err)}</pre></div>`;
});
