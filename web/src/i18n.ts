import type { ClassId, Lang } from "./types";

const strings = {
  pt: {
    title: "Money Value",
    tagline: "Quanto você precisaria ganhar, em reais, para estar em cada classe de renda de cada país?",
    lede: "Limiares de renda de {n} países, ajustados pelo poder de compra e trazidos para preços de {month}.",
    income: "Renda mensal do domicílio",
    incomePlaceholder: "ex.: 8.000",
    members: "Pessoas no domicílio",
    perPerson: "por pessoa",
    perHousehold: "para {n} pessoas",
    mode: "Classes por",
    modePercentile: "Percentil",
    modeMedian: "Mediana (OCDE)",
    view: "Converter por",
    viewPpp: "Poder de compra",
    viewMarket: "Câmbio de mercado",
    tabCompare: "Comparar países",
    tabWorld: "Todos os países",
    tabMethod: "Metodologia",
    addCountry: "Adicionar país",
    searchCountry: "Buscar país…",
    remove: "Remover",
    pinned: "Referência",
    limitReached: "Limite de {n} países nesta tela",
    from: "a partir de",
    upTo: "até",
    median: "Mediana",
    you: "Você",
    youAre: "Você estaria no percentil {p}",
    youClass: "classe {c}",
    timesMedian: "{x}× a mediana",
    classEmpty: "vazia neste país",
    income_type: "Renda",
    consumption_type: "Consumo",
    survey: "Pesquisa",
    modeled: "Sem pesquisa domiciliar: estimativa por modelo do Banco Mundial",
    modeledShort: "modelo",
    lowConfShort: "baixa confiança",
    oldSurvey: "Pesquisa de {y}",
    oldSurveyNote: "A última pesquisa domiciliar é de {y}. A projeção até {r} usa só o crescimento do PIB e pode estar longe da realidade.",
    urban: "Só área urbana",
    consumptionNote: "Mede consumo, não renda: os limiares do topo tendem a ficar subestimados.",
    gini: "Gini",
    palma: "Palma",
    priceLevel: "Nível de preços (EUA = 100)",
    marketUnavailable: "Câmbio de mercado indisponível",
    note_no_ppp: "não há fator de PPC para este território.",
    note_no_exchange_rate: "não há cotação de câmbio disponível.",
    note_currency_change: "a moeda mudou desde 2021 sem taxa de conversão fixa.",
    note_no_inflation: "o FMI não publica inflação recente para este país.",
    note_implausible_price_level: "o câmbio oficial está distorcido (câmbio múltiplo ou inflação muito alta).",
    inflationCarried: "Inflação de {y} estimada com a taxa do ano anterior.",
    sortBy: "Ordenar por",
    sortMedian: "Mediana",
    sortRich: "Limiar do 1% mais rico",
    sortGini: "Desigualdade (Gini)",
    sortYou: "Sua posição",
    sortName: "Nome",
    region: "Região",
    allRegions: "Todas as regiões",
    includeModeled: "Incluir estimativas de baixa confiança",
    countriesShown: "{n} países",
    mapTitleYou: "Sua classe em cada país",
    mapTitleMedian: "Mediana em reais por pessoa",
    mapHintYou: "Informe sua renda acima para ver sua classe em cada país.",
    noData: "Sem dados",
    clickToCompare: "Clique para comparar",
    dotLegend: "Início de cada classe (pontos) e mediana (losango), em R$ por mês, escala logarítmica",
    sources: "Fontes",
    updated: "Dados atualizados em {d}",
    footerPip: "Banco Mundial, Poverty and Inequality Platform (versão {v}, estimativas para {y})",
    footerImf: "FMI, World Economic Outlook ({v})",
    footerBcb: "Banco Central do Brasil: IPCA até {m} e PTAX de {d}",
    footerFx: "Câmbio de mercado: ExchangeRate-API, {d}",
    code: "Código e dados no GitHub",
    shareLink: "Copiar link",
    copied: "Link copiado",
    perMonth: "/mês",
    listCaption: "Onde começa cada classe",
    scrollMore: "Deslize para o lado para ver mais {n} →",
    povertyLines: "Linhas de pobreza do Banco Mundial (US$ 3,00, 4,20 e 8,30 por dia, PPC)",
    classes: "Classes",
    pctRange: { very_low: "10% mais pobres", low: "P10 a P30", middle: "P30 a P70", high: "P70 a P90", very_high: "P90 a P99", rich: "1% mais rico" },
    medRange: { very_low: "abaixo de 50% da mediana", low: "50% a 75% da mediana", middle: "75% a 200% da mediana", high: "200% a 300% da mediana", very_high: "acima de 300% da mediana", rich: "1% mais rico" },
    classNames: { very_low: "Muito baixa", low: "Baixa", middle: "Média", high: "Alta", very_high: "Muito alta", rich: "Rica" },
    regions: {
      LCN: "América Latina e Caribe", MEA: "Oriente Médio, Norte da África, Afeganistão e Paquistão",
      SSF: "África Subsaariana", ECS: "Europa e Ásia Central", EAS: "Leste da Ásia e Pacífico",
      SAS: "Sul da Ásia", NAC: "América do Norte",
    } as Record<string, string>,
    langSwitch: "English",
  },
  en: {
    title: "Money Value",
    tagline: "How much would you need to earn, in Brazilian reais, to be in each income class of each country?",
    lede: "Income thresholds for {n} countries, adjusted for purchasing power and brought to {month} prices.",
    income: "Monthly household income",
    incomePlaceholder: "e.g. 8,000",
    members: "People in household",
    perPerson: "per person",
    perHousehold: "for {n} people",
    mode: "Classes by",
    modePercentile: "Percentile",
    modeMedian: "Median (OECD)",
    view: "Convert by",
    viewPpp: "Purchasing power",
    viewMarket: "Market exchange rate",
    tabCompare: "Compare countries",
    tabWorld: "All countries",
    tabMethod: "Methodology",
    addCountry: "Add country",
    searchCountry: "Search country…",
    remove: "Remove",
    pinned: "Reference",
    limitReached: "Up to {n} countries on this screen",
    from: "from",
    upTo: "up to",
    median: "Median",
    you: "You",
    youAre: "You would be at percentile {p}",
    youClass: "{c} class",
    timesMedian: "{x}× the median",
    classEmpty: "empty in this country",
    income_type: "Income",
    consumption_type: "Consumption",
    survey: "Survey",
    modeled: "No household survey: World Bank model-based estimate",
    modeledShort: "model",
    lowConfShort: "low confidence",
    oldSurvey: "{y} survey",
    oldSurveyNote: "The latest household survey is from {y}. The projection to {r} relies on GDP growth alone and may be far off.",
    urban: "Urban areas only",
    consumptionNote: "Measures consumption, not income: top thresholds tend to be understated.",
    gini: "Gini",
    palma: "Palma",
    priceLevel: "Price level (US = 100)",
    marketUnavailable: "Market exchange rate unavailable",
    note_no_ppp: "there is no PPP factor for this territory.",
    note_no_exchange_rate: "no exchange rate is available.",
    note_currency_change: "the currency changed after 2021 with no fixed conversion rate.",
    note_no_inflation: "the IMF publishes no recent inflation for this country.",
    note_implausible_price_level: "the official exchange rate is distorted (multiple rates or very high inflation).",
    inflationCarried: "{y} inflation estimated with the previous year's rate.",
    sortBy: "Sort by",
    sortMedian: "Median",
    sortRich: "Top 1% threshold",
    sortGini: "Inequality (Gini)",
    sortYou: "Your position",
    sortName: "Name",
    region: "Region",
    allRegions: "All regions",
    includeModeled: "Include low-confidence estimates",
    countriesShown: "{n} countries",
    mapTitleYou: "Your class in each country",
    mapTitleMedian: "Median in reais per person",
    mapHintYou: "Enter your income above to see your class in each country.",
    noData: "No data",
    clickToCompare: "Click to compare",
    dotLegend: "Start of each class (dots) and median (diamond), in R$ per month, log scale",
    sources: "Sources",
    updated: "Data updated on {d}",
    footerPip: "World Bank, Poverty and Inequality Platform (release {v}, estimates for {y})",
    footerImf: "IMF, World Economic Outlook ({v})",
    footerBcb: "Banco Central do Brasil: IPCA through {m} and PTAX of {d}",
    footerFx: "Market exchange rates: ExchangeRate-API, {d}",
    code: "Code and data on GitHub",
    shareLink: "Copy link",
    copied: "Link copied",
    perMonth: "/month",
    listCaption: "Where each class starts",
    scrollMore: "Scroll sideways to see {n} more →",
    povertyLines: "World Bank poverty lines (US$ 3.00, 4.20 and 8.30 a day, PPP)",
    classes: "Classes",
    pctRange: { very_low: "Poorest 10%", low: "P10 to P30", middle: "P30 to P70", high: "P70 to P90", very_high: "P90 to P99", rich: "Top 1%" },
    medRange: { very_low: "below 50% of median", low: "50% to 75% of median", middle: "75% to 200% of median", high: "200% to 300% of median", very_high: "above 300% of median", rich: "Top 1%" },
    classNames: { very_low: "Very low", low: "Low", middle: "Middle", high: "High", very_high: "Very high", rich: "Rich" },
    regions: {
      LCN: "Latin America & Caribbean", MEA: "Middle East, North Africa, Afghanistan & Pakistan",
      SSF: "Sub-Saharan Africa", ECS: "Europe & Central Asia", EAS: "East Asia & Pacific",
      SAS: "South Asia", NAC: "North America",
    } as Record<string, string>,
    langSwitch: "Português",
  },
};

export type Strings = typeof strings.pt;
let lang: Lang = "pt";

export function setLang(l: Lang): void {
  lang = l;
  document.documentElement.lang = l === "pt" ? "pt-BR" : "en";
}
export const getLang = (): Lang => lang;
export const S = (): Strings => strings[lang];

/** Translate a key and fill {placeholders}. */
export function t(key: keyof Strings, vars: Record<string, string | number> = {}): string {
  const value = strings[lang][key];
  if (typeof value !== "string") return String(key);
  return value.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

export const className = (id: ClassId): string => strings[lang].classNames[id];

const locale = () => (lang === "pt" ? "pt-BR" : "en-US");

export function brl(value: number): string {
  return new Intl.NumberFormat(locale(), { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(value);
}

export function brlCompact(value: number): string {
  return new Intl.NumberFormat(locale(), {
    style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: value >= 1000 && value < 10000 ? 1 : 0,
  }).format(value);
}

export function num(value: number, digits = 0): string {
  return new Intl.NumberFormat(locale(), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
}

export function monthLabel(isoMonth: string): string {
  const [y, m] = isoMonth.split("-").map(Number);
  return new Intl.DateTimeFormat(locale(), { month: "long", year: "numeric" }).format(new Date(y, m - 1, 15));
}

const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "October 2026" (IMF vintage, always English) in the current language. */
export function vintageLabel(v: string): string {
  const [name, year] = v.split(" ");
  const m = EN_MONTHS.indexOf(name);
  return m >= 0 && year ? monthLabel(`${year}-${String(m + 1).padStart(2, "0")}`) : v;
}

export function dateLabel(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", year: "numeric" }).format(d);
}

export function flag(iso2: string | null): string {
  if (!iso2 || iso2.length !== 2) return "";
  return String.fromCodePoint(...[...iso2.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}
