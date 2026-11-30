# Metodologia · Methodology

[Português](#português) · [English](#english)

## Português

### 1. Pergunta e unidade de análise

Queremos o limiar de renda que define cada classe em cada país, expresso numa única unidade comparável: **reais por pessoa por mês, com o poder de compra do Brasil, a preços do mês mais recente do IPCA**.

A unidade de análise é a do Banco Mundial: **renda (ou consumo) domiciliar per capita**, isto é, a renda total do domicílio dividida pelo número de moradores, sem escala de equivalência. A calculadora do site segue a mesma regra: renda do domicílio ÷ número de pessoas.

### 2. Distribuições: Poverty and Inequality Platform (PIP)

O PIP harmoniza mais de 2.000 pesquisas domiciliares e expressa o bem-estar em dólares PPC de 2021 por pessoa por dia. Usamos dois produtos da API:

1. **Quantis no ano de referência.** Para cada fração *p* da grade (31 pontos, de P1 a P99, mais densos nos cortes de classe e na cauda superior), pedimos ao PIP a linha de renda abaixo da qual vive *p* da população (`popshare`), para todos os países, com `fill_gaps=true`. O PIP projeta (*lineup*) cada distribuição do ano da última pesquisa até o ano pedido, usando o crescimento do PIB per capita ou do consumo das famílias das contas nacionais, sem alterar a desigualdade. Na versão de setembro de 2026, o *nowcast* já chega a 2026, então todos os países são comparados no mesmo ano.
2. **Última pesquisa de cada país**, de onde vêm o tipo de bem-estar (renda ou consumo), o índice de Gini, a fatia de cada decil e o fator de PPC que o PIP usou.

Para microdados, o PIP calcula os quantis diretamente. Para dados agrupados, ajusta curvas de Lorenz paramétricas (Beta de Kakwani e Quadrática Geral de Villaseñor-Arnold).

**Regras de qualidade aplicadas no pipeline:**

- Empates no início da distribuição (rendas truncadas pela pesquisa) são aceitos até P5 e separados por um incremento mínimo; acima disso o país seria descartado.
- **Baixa confiança**: países sem pesquisa (distribuição imputada por modelo do Banco Mundial) ou com pesquisa de mais de 10 anos. Décadas de crescimento do PIB dizem pouco sobre a renda dos domicílios. A Guiana, com pesquisa de 1998 e um boom do petróleo, apareceria com mediana acima da dos EUA. Esses países ficam marcados e fora da lista mundial por padrão.

### 3. Conversão para reais (visão por poder de compra)

```
R$/pessoa/mês = Q_p × 365/12 × PPC_BR,2021 × I_t / Ī_2021
```

- `PPC_BR,2021`: fator de PPC do consumo das famílias que o PIP usa para o Brasil (R$ por dólar internacional de 2021).
- `I_t / Ī_2021`: índice do IPCA no mês mais recente dividido pela média de 2021, o período-base das PPCs. O índice é montado encadeando as variações mensais da série 433 do SGS.

Como `Q_p` já está em termos reais (preços de 2021, paridade de poder de compra), a inflação do outro país não entra nessa visão. O resultado é o custo, no Brasil de hoje, da cesta que aquele limiar compra no país de destino.

### 4. Conversão pelo câmbio de mercado

```
Moeda local hoje = Q_p × 365/12 × PPC_país,2021 × u × P(d) / P̄_2021
R$ = moeda local ÷ (moeda local por US$) × PTAX
```

- `P(d) / P̄_2021`: nível de preços ao consumidor na data `d` do câmbio, relativo à média de 2021, montado com a inflação média anual do WEO do FMI. Cada média anual é tratada como o nível de 1º de julho daquele ano; entre dois meios de ano o nível cresce geometricamente à taxa do ano seguinte. Isso põe preços e câmbio na mesma data. Usar só a média anual subestimaria os preços de novembro em cerca de 1% nos países de inflação baixa e em 8% (Argentina), 10% (Turquia) e 16% (Irã) nos de inflação alta. Se a inflação do ano corrente ainda não foi publicada, usamos a do ano anterior e sinalizamos no site.

Não é uma simples conversão de um valor em dólar. O limiar é reconstruído em moeda local (PPC do próprio país + inflação local) e só então convertido pelo câmbio. O dólar é apenas uma moeda-ponte: o resultado é igual ao de converter a moeda local direto para reais pela taxa cruzada.
- `u`: conversão de unidades quando o país trocou de moeda ou redenominou desde a série do PIP (Croácia e Bulgária para o euro, Serra Leoa, Belarus, Mauritânia).
- Câmbio: PTAX de venda do Banco Central para o real e ExchangeRate-API para as demais moedas, ambos diários.
- Sem PPC do PIP (países sem pesquisa, ou com PPCs separadas para área urbana e rural, como a China), usamos a PPC implícita do FMI para 2021, baseada no PIB.

A razão entre as duas visões é o **nível de preços** do país. Ele é calculado contra os EUA (EUA = 100) e passa por duas checagens:

1. **Faixa plausível**: entre 10 e 300. Fora disso, o câmbio oficial está quase certamente distorcido (câmbio múltiplo, hiperinflação) e a visão por câmbio não é exibida. Hoje isso acontece com Venezuela, Sudão, Iêmen e Somália.
2. **Validação externa**: comparamos nosso nível de preços (PPC do consumo) com o nível implícito nas PPCs do FMI (PPC do PIB). A correlação de postos de Spearman fica em torno de 0,93 em 164 países e é recalculada a cada atualização (`meta.price_level_validation`). As discrepâncias restantes são casos de unidade monetária: a Libéria, por exemplo, é reportada em dólares pelo FMI.

### 5. Classes

| Classe | Por percentil (posição) | Por mediana (distância) |
|---|---|---|
| Muito baixa | P0–P10 | < 0,5 × mediana (linha de pobreza relativa da OCDE) |
| Baixa | P10–P30 | 0,5–0,75 × mediana |
| Média | P30–P70 | 0,75–2 × mediana (definição de classe média da OCDE, *Under Pressure: The Squeezed Middle Class*, 2019) |
| Alta | P70–P90 | 2–3 × mediana |
| Muito alta | P90–P99 | > 3 × mediana |
| Rica | P99+ | P99+ |

O topo é sempre o 1% mais rico, nos dois modos. Se 3 × mediana passar do P99 (distribuições muito comprimidas), a classe "muito alta" fica vazia naquele país. Por percentil, a classe média tem sempre 40% da população. Por mediana, o tamanho dela varia: 74% na Índia (consumo), 69% na Noruega, 42% no Brasil, 37% na África do Sul.

### 6. Estatística da distribuição

- **Interpolação**: entre dois quantis da grade, linear no logaritmo da renda, coerente com o miolo aproximadamente log-normal das distribuições de renda. Abaixo do P1, linear até zero.
- **Cauda de Pareto acima do P99**: `1 − F(x) = 0,01 · (x / Q99)^(−α)`, com `α = ln[(1 − 0,90)/(1 − 0,99)] / ln(Q99/Q90) = ln 10 / ln(Q99/Q90)`, limitado a [1,2; 6]. α menor significa cauda mais pesada: Brasil ≈ 2,0, EUA ≈ 2,7, Noruega ≈ 3,9.
- **Indicadores**: Gini, razão de Palma (fatia dos 10% do topo ÷ fatia dos 40% da base), P90/P10, média ÷ mediana.
- **Testes**: as funções de distribuição são testadas contra distribuições de Pareto e log-normal com quantis conhecidos (inversão quantil↔CDF, recuperação exata de α, erro de interpolação < 1% na log-normal). A mesma lógica existe em Python (pipeline) e TypeScript (site), com testes nos dois.

### 7. Projeção de reserva

Se uma versão futura do PIP não chegar ao ano de referência, o pipeline completa a diferença com o crescimento do PIB per capita do FMI (PIB real ÷ população), aplicando um *pass-through* de 0,7 para países que medem consumo e 1,0 para os que medem renda. São os valores encontrados em estudos de *nowcast* do Banco Mundial: o crescimento do consumo medido nas pesquisas costuma ficar abaixo do das contas nacionais. A projeção é neutra em distribuição: todos os quantis crescem à mesma taxa.

O ano de referência não é fixo: é o ano do IPCA mais recente. Quando sai o IPCA de janeiro, o pipeline passa a pedir ao PIP estimativas para o novo ano (uma vez por versão do PIP) e completa com o FMI o que faltar.

### Linhas de pobreza

As linhas internacionais do Banco Mundial em PPC de 2021 (US$ 3,00, US$ 4,20 e US$ 8,30 por pessoa por dia) são convertidas pelo mesmo fator da seção 3 e aparecem tracejadas no gráfico de todos os países, na visão por poder de compra.

### 8. Atualização

| Fonte | Frequência de publicação | O que o pipeline faz |
|---|---|---|
| ExchangeRate-API, PTAX | diária | baixa todo dia |
| IPCA | mensal (por volta do dia 10) | baixa todo dia, muda uma vez por mês |
| FMI WEO | abril e outubro | baixa todo dia, muda duas vezes por ano |
| PIP | 2 a 3 versões por ano | consulta a versão todo dia e baixa só quando ela muda |

Cada fonte é independente: se uma falhar, as outras seguem e o site usa o último extrato salvo dela (`meta.sources_failed`).

### 9. Limitações

1. **Topo subestimado.** Os ricos respondem menos às pesquisas e declaram menos renda. Dados fiscais (World Inequality Database) mostram concentração bem maior no topo, sobretudo no Brasil. O limiar de "rica" é um piso.
2. **Renda × consumo.** 83 dos 148 países de alta confiança medem consumo. O consumo fica abaixo da renda, e a diferença cresce no topo porque a taxa de poupança cresce com a renda.
3. **Sem escala de equivalência.** Domicílios grandes têm economias de escala que o per capita ignora.
4. **PPC média.** A cesta do ICP é a do consumidor médio. A cesta dos ricos (bens importados, educação privada, viagens) tem preços mais parecidos entre países, então a PPC favorece mais o poder de compra do meio da distribuição do que o do topo.
5. **Renda bruta ou líquida.** A PNAD Contínua registra renda bruta declarada; nos países ricos o PIP usa renda disponível (EU-SILC, LIS), já descontados os impostos. Comparar a renda bruta de um brasileiro com limiares líquidos europeus favorece o brasileiro.
6. **Diferenças em relação ao IBGE.** Para 2024, a média per capita do Brasil no PIP é de cerca de R$ 2.360 (preços de 2024), 17% acima dos R$ 2.020 publicados pelo IBGE com a mesma pesquisa, com desigualdade quase idêntica (Gini 0,503 × 0,506; razão entre a renda média dos 10% mais ricos e a dos 40% mais pobres: 13,1 × 13,4). A diferença vem do conceito de renda harmonizado: a metodologia SEDLAC, usada pelo Banco Mundial na América Latina, por exemplo, soma o aluguel imputado de quem mora em imóvel próprio. Os limiares brasileiros ficam uns 15% a 20% acima dos que se obteriam com os números do IBGE, mas a comparação entre países fica coerente.
7. **Cauda superior.** O α de Pareto estimado entre P90 e P99 (≈ 2,0 no Brasil) indica uma cauda mais pesada que a do próprio topo da pesquisa (a média do 1% mais rico publicada pelo IBGE implica α ≈ 2,5) e mais leve que a dos dados fiscais. Ele afeta só a calculadora acima do P99.

---

## English

### 1. Question and unit of analysis

We want the income threshold that defines each class in each country, expressed in a single comparable unit: **Brazilian reais per person per month, at Brazilian purchasing power, at the prices of the latest IPCA month**.

The unit is the World Bank's: **per capita household income (or consumption)**, total household welfare divided by the number of members, with no equivalence scale. The site's calculator follows the same rule.

### 2. Distributions: Poverty and Inequality Platform (PIP)

PIP harmonizes more than 2,000 household surveys and expresses welfare in 2021 PPP dollars per person per day. We use two API products:

1. **Quantiles in the reference year.** For each share *p* on the grid (31 points, P1 to P99, denser at class cuts and in the upper tail), we ask PIP for the income line below which *p* of the population lives (`popshare`), for every country, with `fill_gaps=true`. PIP lines up each distribution from its latest survey year to the requested year using national-accounts growth (GDP or household consumption per capita), holding inequality constant. In the September 2026 release the nowcast already reaches 2026, so all countries are compared in the same year.
2. **Each country's latest survey**, for the welfare type (income or consumption), Gini index, decile shares and the PPP factor PIP used.

With microdata PIP computes quantiles directly; with grouped data it fits parametric Lorenz curves (Kakwani's Beta and Villaseñor-Arnold's General Quadratic).

**Quality rules applied by the pipeline:**

- Ties at the bottom (bottom-coded incomes) are accepted up to P5 and nudged apart; beyond that the country would be dropped.
- **Low confidence**: countries with no survey (World Bank model-based distribution) or a survey older than 10 years. Decades of GDP growth say little about household incomes: Guyana, with a 1998 survey and an oil boom, would show a median above the US. These countries are flagged and left out of the world list by default.

### 3. Conversion to reais (purchasing power view)

```
R$/person/month = Q_p × 365/12 × PPP_BR,2021 × I_t / Ī_2021
```

`PPP_BR,2021` is the household-consumption PPP factor PIP uses for Brazil; `I_t / Ī_2021` is the IPCA index in the latest month over its 2021 average (the PPP base period), chained from SGS series 433. Since `Q_p` is already real (2021 prices, PPP), the destination country's inflation does not enter this view.

### 4. Market exchange rate conversion

```
Local currency today = Q_p × 365/12 × PPP_country,2021 × u × P(d) / P̄_2021
R$ = local currency ÷ (local currency per US$) × PTAX
```

`P(d) / P̄_2021` is the consumer price level on the exchange-rate date `d` relative to the 2021 average, built from IMF WEO annual average inflation: each annual average is placed at 1 July and the level grows geometrically between mid-years at the later year's rate, so prices and the exchange rate refer to the same day (using the annual average alone would understate November prices by about 1% in low-inflation countries and by 8% in Argentina, 10% in Turkey and 16% in Iran; if the current year's rate is not yet published, the previous one is carried forward and flagged). This is not a plain dollar conversion: the threshold is rebuilt in local currency first, and the dollar is only a bridge, so the result equals a direct local-currency-to-real cross rate; `u` converts currency units after redenominations or euro adoption (Croatia, Bulgaria, Sierra Leone, Belarus, Mauritania). Exchange rates are the central bank's PTAX for the real and ExchangeRate-API for other currencies, both daily. Without a PIP PPP (no survey, or separate urban/rural PPPs as in China), we fall back to the IMF's GDP-based implied PPP for 2021.

The ratio between the two views is the country's **price level**, computed against the US (US = 100), with two checks: a plausibility band of 10 to 300 (outside it the official rate is almost surely distorted and the market view is withheld; currently Venezuela, Sudan, Yemen and Somalia), and an external validation against the price level implied by IMF PPPs (GDP-based). The Spearman rank correlation is about 0.93 across 164 countries, recomputed at every update (`meta.price_level_validation`). The remaining gaps are currency-unit cases (e.g. the IMF reports Liberia in US dollars).

### 5. Classes

| Class | By percentile (rank) | By median (distance) |
|---|---|---|
| Very low | P0–P10 | < 0.5 × median (OECD relative poverty line) |
| Low | P10–P30 | 0.5–0.75 × median |
| Middle | P30–P70 | 0.75–2 × median (OECD middle class, *Under Pressure: The Squeezed Middle Class*, 2019) |
| High | P70–P90 | 2–3 × median |
| Very high | P90–P99 | > 3 × median |
| Rich | P99+ | P99+ |

The top is always the richest 1%. If 3 × median exceeds P99, "very high" is empty in that country. By percentile the middle class always holds 40% of people; by median its size varies: 74% in India (consumption), 69% in Norway, 42% in Brazil, 37% in South Africa.

### 6. Distribution statistics

- **Interpolation** between grid quantiles is linear in log income; below P1, linear to zero.
- **Pareto tail above P99**: `1 − F(x) = 0.01 · (x / Q99)^(−α)`, `α = ln 10 / ln(Q99/Q90)`, bounded to [1.2, 6]. Lower α means a heavier tail: Brazil ≈ 2.0, US ≈ 2.7, Norway ≈ 3.9.
- **Indicators**: Gini, Palma ratio (top 10% share ÷ bottom 40% share), P90/P10, mean ÷ median.
- **Tests**: distribution functions are tested against Pareto and log-normal distributions with known quantiles (quantile↔CDF inversion, exact α recovery, < 1% interpolation error on a log-normal), in both Python and TypeScript.

### 7. Fallback projection

If a future PIP release lags behind the reference year, the pipeline bridges the gap with IMF real GDP per capita growth and a pass-through of 0.7 for consumption-based countries and 1.0 for income-based ones, the values found in World Bank nowcasting studies (survey consumption growth tends to trail national accounts). The projection is distribution-neutral. The reference year follows the latest IPCA month: once January's IPCA is out, PIP is asked for the new year (once per release) and the IMF fills any gap.

### Poverty lines

The World Bank's international lines in 2021 PPP (US$ 3.00, 4.20 and 8.30 per person per day) are converted with the factor in section 3 and drawn as dashed lines in the all-countries chart (purchasing power view).

### 8. Updates

Exchange rates daily; IPCA monthly; IMF WEO in April and October; PIP 2–3 times a year (checked daily, downloaded only when a new release appears). Sources are independent: if one fails, the others proceed and the site uses its last saved extract (`meta.sources_failed`).

### 9. Limitations

1. **Understated top**: the rich respond and report less; tax data (World Inequality Database) show far higher top concentration, especially in Brazil. The "rich" threshold is a floor.
2. **Income vs consumption**: 83 of the 148 high-confidence countries measure consumption, which falls short of income, more so at the top.
3. **No equivalence scale**: per capita ignores economies of scale in large households.
4. **Average PPP basket**: the rich consume goods whose prices vary less across countries, so PPP flatters the purchasing power of the middle more than that of the top.
5. **Gross or net income**: the PNAD Contínua records reported gross income, while PIP uses disposable income (EU-SILC, LIS) for rich countries. Comparing a Brazilian's gross income with European net thresholds flatters the Brazilian.
6. **Difference from IBGE**: for 2024, PIP's mean per capita income for Brazil is about R$ 2,360 (2024 prices), 17% above IBGE's R$ 2,020 from the same survey, with nearly identical inequality (Gini 0.503 vs 0.506; top 10% to bottom 40% mean income ratio 13.1 vs 13.4). The gap comes from the harmonized income concept (SEDLAC, used by the World Bank in Latin America, adds imputed rent for owner-occupiers, for example). Brazilian thresholds sit about 15% to 20% above what IBGE figures would give, but the cross-country comparison stays consistent.
7. **Upper tail**: the Pareto α estimated between P90 and P99 (≈ 2.0 for Brazil) implies a heavier tail than the survey's own top percentile (IBGE's published top 1% mean implies α ≈ 2.5) and a lighter one than tax data. It only affects the calculator above P99.
