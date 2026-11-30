import { brl, dateLabel, monthLabel, num, vintageLabel } from "../i18n";
import type { Ctx } from "../main";

export function renderMethod(root: HTMLElement, ctx: Ctx): void {
  const m = ctx.data.meta;
  const n = ctx.data.countries.length;
  const surveyed = ctx.data.countries.filter((c) => !c.modeled).length;
  const old = ctx.data.countries.filter((c) => c.low_confidence === "old_survey").length;
  const consumption = ctx.data.countries.filter((c) => !c.modeled && c.welfare_type === "consumption").length;
  const withMarket = ctx.data.countries.filter((c) => c.conv.market != null).length;
  const v = {
    n, surveyed, consumption, withMarket, old, stale: m.stale_survey_years, modeled: n - surveyed,
    ptCons: num(m.passthrough.consumption, 1), ptInc: num(m.passthrough.income, 1),
    pov: m.poverty_lines.map((p) => `<tr><td>US$ ${num(p.usd_ppp_day, 2)}</td><td>${brl(p.usd_ppp_day * m.days_per_month * m.brazil.ppp_2021 * m.brazil.ipca_ratio_vs_2021)}</td></tr>`).join(""),
    ppp: num(m.brazil.ppp_2021, 4),
    ipca: num(m.brazil.ipca_ratio_vs_2021, 4),
    month: monthLabel(m.price_month),
    ptax: num(m.brazil.brl_per_usd, 4),
    ptaxDate: dateLabel(m.brazil.ptax_date),
    pip: m.sources.pip_version.slice(0, 8),
    weo: vintageLabel(m.sources.weo_vintage),
    year: m.reference_year,
    factor: num(m.days_per_month * m.brazil.ppp_2021 * m.brazil.ipca_ratio_vs_2021, 2),
    rho: m.price_level_validation ? num(m.price_level_validation.spearman, 2) : "–",
    rhoN: m.price_level_validation?.n ?? 0,
  };
  root.innerHTML = `<article class="method">${ctx.state.lang === "pt" ? pt(v) : en(v)}</article>`;
}

type V = Record<string, string | number>;

const pt = (v: V) => `
<h2>A pergunta</h2>
<p>Quanto uma pessoa precisaria ganhar por mês, em reais e com o poder de compra do Brasil, para estar em cada classe de renda de outro país? E, ao contrário: com a minha renda, em que ponto da distribuição de cada país eu estaria?</p>

<h2>De onde vêm os dados</h2>
<table>
<tr><th>Dado</th><th>Fonte</th><th>Atualização</th></tr>
<tr><td>Distribuição da renda ou do consumo per capita, ${v.n} países</td><td>Banco Mundial, Poverty and Inequality Platform (PIP), versão ${v.pip}, PPC de 2021</td><td>2 a 3 vezes por ano</td></tr>
<tr><td>Projeção da renda real para ${v.year}</td><td>Nowcast do próprio PIP (usa crescimento das contas nacionais)</td><td>a cada versão do PIP</td></tr>
<tr><td>Inflação e crescimento dos demais países</td><td>FMI, World Economic Outlook (${v.weo})</td><td>abril e outubro</td></tr>
<tr><td>IPCA e dólar PTAX</td><td>Banco Central do Brasil (SGS 433 e 1)</td><td>mensal e diária</td></tr>
<tr><td>Câmbio de mercado das outras moedas</td><td>ExchangeRate-API</td><td>diária</td></tr>
</table>
<p>O site é reconstruído todo dia por uma rotina automática: baixa o que mudou, refaz as contas e publica. O PIP só é baixado de novo quando o Banco Mundial lança uma versão nova.</p>

<h2>Por que paridade de poder de compra</h2>
<p>Câmbio de mercado mede quanto uma moeda vale em outra, não quanto ela compra. Serviços não comercializáveis (aluguel, cabeleireiro, restaurante) são mais baratos em países de renda menor, porque os salários lá são menores (efeito Balassa-Samuelson). A paridade de poder de compra (PPC) do International Comparison Program corrige isso. Um dólar PPC compra a mesma cesta de consumo em qualquer país.</p>

<h2>O cálculo</h2>
<h3>1. Limiar de cada classe no país de destino</h3>
<p>Para cada país, o PIP informa a renda (ou consumo) per capita abaixo da qual vive uma fração p da população, em dólares PPC de 2021 por dia: o quantil Q<sub>p</sub>. Pedimos ao PIP 31 quantis (P1 a P99), já projetados para ${v.year}.</p>
<h3>2. Conversão para reais com poder de compra brasileiro</h3>
<div class="formula">R$ por pessoa por mês = Q_p × (365/12) × PPC_Brasil,2021 × (IPCA de ${v.month} ÷ IPCA médio de 2021)

PPC_Brasil,2021 = ${v.ppp} R$ por dólar PPC (fator usado pelo PIP)
IPCA de ${v.month} ÷ média de 2021 = ${v.ipca}
Fator final = ${v.factor} R$ por mês para cada dólar PPC por dia</div>
<p>Como o PIP já mede tudo em termos reais, a inflação do outro país não entra nessa visão. O resultado responde: quantos reais, gastos no Brasil hoje, compram o mesmo que aquele limiar compra lá.</p>
<h3>3. Visão por câmbio de mercado</h3>
<div class="formula">Moeda local hoje = Q_p × (365/12) × PPC_país,2021 × (preços na data do câmbio ÷ preços médios de 2021)
R$ = moeda local ÷ (moeda local por US$, hoje) × PTAX (${v.ptax} R$/US$ em ${v.ptaxDate})</div>
<p>Não é só converter um valor em dólar. Primeiro reconstruímos o limiar em moeda local: o dólar PPC vira moeda local pelo fator de PPC do próprio país, e a inflação local de 2021 até hoje (FMI) atualiza esse valor. Só então entra o câmbio. O dólar serve apenas de ponte (é uma taxa cruzada) e o resultado é o mesmo que converter a moeda local direto para reais. A inflação anual do FMI é uma média do ano, então ela é interpolada até a data do câmbio. Sem isso, em países com inflação alta, o preço local ficaria defasado em relação ao câmbio do dia (cerca de 8% na Argentina e 16% no Irã).</p>
<p>É quanto você precisaria levar daqui, convertendo pelo câmbio, para ter aquele limiar em moeda local. A razão entre as duas visões é o nível de preços do país em relação ao Brasil. Calculamos esse nível para ${v.withMarket} países. Como validação externa, comparamos com o nível de preços implícito nas PPCs do FMI (baseadas no PIB, não no consumo): a correlação de postos de Spearman é ${v.rho} em ${v.rhoN} países. Onde o câmbio oficial é distorcido (câmbio múltiplo, hiperinflação) ou a moeda mudou sem taxa fixa, a visão por câmbio não é exibida.</p>

<h2>As classes</h2>
<table>
<tr><th>Classe</th><th>Por percentil (posição)</th><th>Por mediana (distância, estilo OCDE)</th></tr>
<tr><td>Muito baixa</td><td>10% mais pobres</td><td>abaixo de 50% da mediana (linha de pobreza relativa)</td></tr>
<tr><td>Baixa</td><td>P10 a P30</td><td>50% a 75% da mediana</td></tr>
<tr><td>Média</td><td>P30 a P70</td><td>75% a 200% da mediana (definição da OCDE)</td></tr>
<tr><td>Alta</td><td>P70 a P90</td><td>200% a 300% da mediana</td></tr>
<tr><td>Muito alta</td><td>P90 a P99</td><td>acima de 300% da mediana</td></tr>
<tr><td>Rica</td><td>1% mais rico</td><td>1% mais rico</td></tr>
</table>
<p>O percentil diz em que ponto da fila você está. O múltiplo da mediana diz quão longe do meio você está. Em países muito desiguais, poucas pessoas ficam perto da mediana, então a classe média pelo critério da OCDE encolhe, mesmo que pelo percentil ela tenha sempre 40% da população.</p>

<h2>Estatística</h2>
<h3>Interpolação entre quantis</h3>
<p>Entre dois quantis da grade, interpolamos linearmente no logaritmo da renda, coerente com o formato aproximadamente log-normal do miolo das distribuições de renda.</p>
<h3>Cauda de Pareto acima do P99</h3>
<p>Para rendas acima do P99 (usadas na calculadora e no topo do gráfico), supomos uma cauda de Pareto, o modelo padrão para rendas altas:</p>
<div class="formula">1 − F(x) = 0,01 × (x / Q99)^(−α)        α = ln(10) / ln(Q99 / Q90)</div>
<p>O coeficiente α é estimado em cada país a partir de P90 e P99. Quanto menor o α, mais pesada é a cauda e mais concentrado é o topo.</p>
<h3>Desigualdade</h3>
<p>Mostramos o índice de Gini e a razão de Palma (fatia da renda dos 10% mais ricos dividida pela fatia dos 40% mais pobres) da pesquisa mais recente. O Palma se concentra nas pontas da distribuição, onde está quase toda a variação entre países.</p>
<h3>Projeção para ${v.year}</h3>
<p>O PIP projeta cada distribuição do ano da última pesquisa até ${v.year} com o crescimento do PIB per capita (ou do consumo das famílias), sem mudar a desigualdade. Se uma versão futura do PIP ficar atrás do ano de referência, o pipeline completa a diferença com o crescimento do PIB per capita do FMI, com repasse de ${v.ptCons} para países que medem consumo e ${v.ptInc} para os que medem renda, valores encontrados em estudos de nowcast do Banco Mundial (o crescimento do consumo medido nas pesquisas costuma ficar abaixo do das contas nacionais). O ano de referência acompanha o IPCA: quando sair o IPCA de janeiro, o site passa a projetar a renda para o ano novo.</p>

<h2>Linhas de pobreza</h2>
<p>As linhas internacionais do Banco Mundial, em PPC de 2021, convertidas pelo mesmo fator. Elas aparecem tracejadas no gráfico de todos os países.</p>
<table><tr><th>Linha (por pessoa, por dia)</th><th>Em reais por pessoa, por mês</th></tr>${v.pov}</table>

<h2>Limitações</h2>
<ul>
<li><b>O topo é subestimado.</b> Pesquisas domiciliares captam mal os mais ricos, que respondem menos e declaram menos. O limiar de "rica" é um piso conservador. Dados fiscais (World Inequality Database) mostram um topo bem mais alto, sobretudo no Brasil.</li>
<li><b>Renda ou consumo.</b> ${v.consumption} dos ${v.surveyed} países com pesquisa medem consumo, não renda (quase toda a África e o Sul da Ásia). O consumo fica abaixo da renda, mais ainda no topo, porque os ricos poupam.</li>
<li><b>Per capita, sem escala de equivalência.</b> O PIP divide a renda do domicílio pelo número de moradores e ignora economias de escala. A calculadora segue a mesma regra.</li>
<li><b>A cesta da PPC é a média.</b> Ela representa mal o que os ricos consomem (importados, escola particular, viagens), cujo preço varia menos entre países.</li>
<li><b>Estimativas de baixa confiança.</b> ${v.modeled} territórios (Arábia Saudita, Singapura, Nova Zelândia, entre outros) não têm pesquisa pública, e o Banco Mundial estima a distribuição por modelo. Outros ${v.old} países têm pesquisa com mais de ${v.stale} anos, e a projeção até ${v.year} depende só do PIB (a Guiana, com pesquisa de 1998 e o boom do petróleo, é o caso extremo). Esses países aparecem marcados e ficam fora da lista mundial por padrão.</li>
<li><b>Renda bruta ou líquida.</b> No Brasil, a PNAD Contínua registra a renda bruta declarada. Nos países ricos, o PIP usa renda disponível (EU-SILC, LIS), já descontados os impostos. Comparar a renda bruta de um brasileiro com limiares líquidos europeus favorece o brasileiro. Na calculadora, use a renda líquida para comparar com países ricos.</li>
<li><b>Diferença em relação ao IBGE.</b> Para 2024, o PIP dá ao Brasil renda média per capita de cerca de R$ 2.360 (a preços de 2024), 17% acima dos R$ 2.020 publicados pelo IBGE com a mesma pesquisa. A desigualdade é praticamente a mesma (Gini 0,503 no PIP e 0,506 no IBGE; os 10% mais ricos ganham 13,1 e 13,4 vezes o que ganham os 40% mais pobres). A diferença vem do conceito de renda da harmonização do Banco Mundial: a metodologia usada para a América Latina (SEDLAC), por exemplo, soma o aluguel imputado de quem mora em imóvel próprio. Os limiares brasileiros do site ficam, portanto, uns 15% a 20% acima dos que se calculariam com os números do IBGE. Isso mantém a comparação entre países coerente, porque todos passam pela mesma harmonização.</li>
</ul>
`;

const en = (v: V) => `
<h2>The question</h2>
<p>How much would a person need to earn per month, in Brazilian reais and with Brazilian purchasing power, to be in each income class of another country? And the other way around: with my income, where would I stand in each country's distribution?</p>

<h2>Where the data come from</h2>
<table>
<tr><th>Data</th><th>Source</th><th>Updated</th></tr>
<tr><td>Distribution of per capita income or consumption, ${v.n} countries</td><td>World Bank, Poverty and Inequality Platform (PIP), release ${v.pip}, 2021 PPPs</td><td>2 to 3 times a year</td></tr>
<tr><td>Real income projected to ${v.year}</td><td>PIP's own nowcast (national-accounts growth)</td><td>every PIP release</td></tr>
<tr><td>Inflation and growth in other countries</td><td>IMF, World Economic Outlook (${v.weo})</td><td>April and October</td></tr>
<tr><td>IPCA and PTAX dollar rate</td><td>Banco Central do Brasil (SGS 433 and 1)</td><td>monthly and daily</td></tr>
<tr><td>Market exchange rates for other currencies</td><td>ExchangeRate-API</td><td>daily</td></tr>
</table>
<p>The site is rebuilt every day by an automated job: it downloads what changed, redoes the calculations and publishes. PIP is downloaded again only when the World Bank ships a new release.</p>

<h2>Why purchasing power parity</h2>
<p>Market exchange rates measure what a currency is worth in another, not what it buys. Non-traded services (rent, haircuts, restaurants) are cheaper in lower-income countries because wages there are lower (the Balassa-Samuelson effect). Purchasing power parities from the International Comparison Program correct for this: one PPP dollar buys the same consumption basket in every country.</p>

<h2>The calculation</h2>
<h3>1. Class thresholds in the destination country</h3>
<p>For each country, PIP gives the per capita income (or consumption) below which a share p of the population lives, in 2021 PPP dollars per day: the quantile Q<sub>p</sub>. We request 31 quantiles (P1 to P99), already projected to ${v.year}.</p>
<h3>2. Conversion to reais at Brazilian purchasing power</h3>
<div class="formula">R$ per person per month = Q_p × (365/12) × PPP_Brazil,2021 × (IPCA of ${v.month} ÷ 2021 average IPCA)

PPP_Brazil,2021 = ${v.ppp} R$ per PPP dollar (factor used by PIP)
IPCA of ${v.month} ÷ 2021 average = ${v.ipca}
Final factor = ${v.factor} R$ per month for each PPP dollar per day</div>
<p>Because PIP already measures everything in real terms, the other country's inflation does not enter this view. The result answers: how many reais, spent in Brazil today, buy what that threshold buys there.</p>
<h3>3. Market exchange rate view</h3>
<div class="formula">Local currency today = Q_p × (365/12) × PPP_country,2021 × (prices on the exchange-rate date ÷ 2021 average prices)
R$ = local currency ÷ (local currency per US$, today) × PTAX (${v.ptax} R$/US$ on ${v.ptaxDate})</div>
<p>This is not a plain dollar conversion. The threshold is first rebuilt in local currency: the PPP dollar becomes local currency through the country's own PPP factor, and local inflation since 2021 (IMF) updates it. Only then does the exchange rate come in. The dollar is just a bridge (a cross rate), so the result equals converting local currency straight into reais. IMF inflation is an annual average, so it is interpolated to the exchange-rate date; otherwise, in high-inflation countries, local prices would lag the day's exchange rate (by about 8% in Argentina and 16% in Iran).</p>
<p>This is how much you would need to bring from Brazil, converted at the exchange rate, to have that threshold in local currency. The ratio between the two views is the country's price level relative to Brazil. We compute it for ${v.withMarket} countries. As an external check we compare it with the price level implied by IMF PPPs (GDP-based, not consumption-based): the Spearman rank correlation is ${v.rho} across ${v.rhoN} countries. Where the official rate is distorted (multiple rates, hyperinflation) or the currency changed without a fixed rate, the market view is not shown.</p>

<h2>The classes</h2>
<table>
<tr><th>Class</th><th>By percentile (rank)</th><th>By median (distance, OECD-style)</th></tr>
<tr><td>Very low</td><td>Poorest 10%</td><td>below 50% of median (relative poverty line)</td></tr>
<tr><td>Low</td><td>P10 to P30</td><td>50% to 75% of median</td></tr>
<tr><td>Middle</td><td>P30 to P70</td><td>75% to 200% of median (OECD definition)</td></tr>
<tr><td>High</td><td>P70 to P90</td><td>200% to 300% of median</td></tr>
<tr><td>Very high</td><td>P90 to P99</td><td>above 300% of median</td></tr>
<tr><td>Rich</td><td>Top 1%</td><td>Top 1%</td></tr>
</table>
<p>The percentile tells you where you are in the queue. The median multiple tells you how far from the middle you are. In very unequal countries few people live near the median, so the OECD middle class shrinks, while by percentile it always holds 40% of the population.</p>

<h2>Statistics</h2>
<h3>Interpolation between quantiles</h3>
<p>Between grid quantiles we interpolate linearly in log income, consistent with the roughly log-normal body of income distributions.</p>
<h3>Pareto tail above P99</h3>
<p>For incomes above P99 (used by the calculator and the top of the chart) we assume a Pareto tail, the standard model for top incomes:</p>
<div class="formula">1 − F(x) = 0.01 × (x / Q99)^(−α)        α = ln(10) / ln(Q99 / Q90)</div>
<p>α is estimated for each country from P90 and P99. The lower α, the heavier the tail and the more concentrated the top.</p>
<h3>Inequality</h3>
<p>We show the Gini index and the Palma ratio (income share of the richest 10% divided by the share of the poorest 40%) from the latest survey. The Palma focuses on the tails, where almost all cross-country variation sits.</p>
<h3>Projection to ${v.year}</h3>
<p>PIP projects each distribution from its latest survey year to ${v.year} using GDP (or household consumption) per capita growth, holding inequality constant. If a future PIP release lags behind the reference year, the pipeline bridges the gap with IMF GDP per capita growth and a pass-through of ${v.ptCons} for consumption-based countries and ${v.ptInc} for income-based ones, values found in World Bank nowcasting studies (consumption growth measured in surveys tends to trail national accounts). The reference year follows the IPCA: once January's IPCA is out, the site projects incomes to the new year.</p>

<h2>Poverty lines</h2>
<p>The World Bank's international lines, in 2021 PPP dollars, converted with the same factor. They appear as dashed lines in the all-countries chart.</p>
<table><tr><th>Line (per person, per day)</th><th>Reais per person, per month</th></tr>${v.pov}</table>

<h2>Limitations</h2>
<ul>
<li><b>The top is understated.</b> Household surveys miss the rich, who respond less and report less. The "rich" threshold is a conservative floor. Tax data (World Inequality Database) show much higher top incomes, especially in Brazil.</li>
<li><b>Income or consumption.</b> ${v.consumption} of the ${v.surveyed} surveyed countries measure consumption, not income (most of Africa and South Asia). Consumption sits below income, more so at the top, because the rich save.</li>
<li><b>Per capita, no equivalence scale.</b> PIP divides household income by the number of members and ignores economies of scale. The calculator follows the same rule.</li>
<li><b>The PPP basket is the average one.</b> It poorly represents what the rich buy (imports, private school, travel), whose prices vary less across countries.</li>
<li><b>Low-confidence estimates.</b> ${v.modeled} territories (Saudi Arabia, Singapore, New Zealand, among others) have no public survey, and the World Bank models their distribution. Another ${v.old} countries have surveys older than ${v.stale} years, so the projection to ${v.year} rests on GDP alone (Guyana, with a 1998 survey and an oil boom, is the extreme case). They are flagged and left out of the world list by default.</li>
<li><b>Gross or net income.</b> In Brazil the PNAD Contínua records reported gross income. For rich countries PIP uses disposable income (EU-SILC, LIS), net of taxes. Comparing a Brazilian's gross income with European net thresholds flatters the Brazilian. In the calculator, enter net income when comparing with rich countries.</li>
<li><b>Difference from IBGE.</b> For 2024, PIP gives Brazil a mean per capita income of about R$ 2,360 (2024 prices), 17% above the R$ 2,020 that IBGE publishes from the same survey. Inequality is practically the same (Gini 0.503 in PIP, 0.506 at IBGE; the richest 10% earn 13.1 and 13.4 times the poorest 40%). The gap comes from the World Bank's income concept: the harmonization used for Latin America (SEDLAC), for example, adds imputed rent for owner-occupiers. Brazilian thresholds on the site are therefore about 15% to 20% above what IBGE figures would give, which keeps the cross-country comparison consistent, since every country goes through the same harmonization.</li>
</ul>
`;
