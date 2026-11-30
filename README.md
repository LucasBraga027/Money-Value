# Money Value

**Quanto você precisaria ganhar, em reais, para ser de classe baixa, média, alta ou rico em cada país do mundo?**
*How much would you need to earn, in Brazilian reais, to be low, middle, high income or rich in each country?*

🔗 **Site:** https://lucasbraga027.github.io/Money-Value/

[Português](#português) · [English](#english)

---

## Português

O Money Value converte as distribuições de renda de 218 países para reais, com o poder de compra do Brasil e preços de hoje. Para cada país ele mostra onde começa cada classe de renda. Se você informar a renda do seu domicílio, ele mostra em que percentil e em que classe você estaria em cada lugar.

### O que dá para fazer

- **Comparar até 6 países lado a lado**, todos na mesma escala logarítmica. O número de colunas visíveis se ajusta à tela: 6 em monitores largos, 4 a 5 em notebooks, 3 em tablets e 2 no celular, com rolagem lateral para o restante.
- **Ver todos os países de uma vez**: um mapa e um gráfico de pontos com os limiares de todas as classes, que dá para ordenar por mediana, limiar do 1% mais rico, Gini ou pela sua posição.
- **Alternar entre duas definições de classe**: por percentil (posição na fila) ou por múltiplos da mediana (distância do meio, no padrão da OCDE).
- **Alternar entre duas conversões**: paridade de poder de compra (quanto o dinheiro compra) ou câmbio de mercado (quanto você precisaria levar daqui).
- **Compartilhar a visão**: o link guarda países, renda, número de pessoas e opções escolhidas.

### De onde vêm os dados

| Dado | Fonte | Frequência |
|---|---|---|
| Distribuição da renda/consumo per capita (31 quantis por país), Gini, fatias por decil | [Banco Mundial – Poverty and Inequality Platform](https://pip.worldbank.org), PPC de 2021 | 2 a 3 versões por ano |
| Projeção da renda real para 2026 | Nowcast do próprio PIP | a cada versão do PIP |
| Inflação, crescimento do PIB, população, PPC implícita | [FMI – World Economic Outlook](https://www.imf.org/external/datamapper) | abril e outubro |
| IPCA mensal e dólar PTAX | [Banco Central do Brasil – SGS](https://dadosabertos.bcb.gov.br) (séries 433 e 1) | mensal / diária |
| Câmbio de mercado das outras moedas | [ExchangeRate-API](https://www.exchangerate-api.com) | diária |

**Atualização automática:** um GitHub Action roda todo dia às 18h23 (Brasília). Ele baixa o que mudou, refaz as contas, salva os dados no repositório (o histórico do git vira o histórico dos dados) e republica o site. O PIP só é baixado de novo quando sai uma versão nova. Se alguma fonte estiver fora do ar, o site usa o último dado salvo e avisa.

### O método em uma fórmula

```
R$ por pessoa por mês = Q_p × (365/12) × PPC_Brasil,2021 × (IPCA de hoje ÷ IPCA médio de 2021)
```

`Q_p` é a renda per capita abaixo da qual vive a fração *p* da população do país, em dólares PPC de 2021 por dia, já projetada para 2026. O resultado responde: quantos reais, gastos no Brasil hoje, compram o mesmo que aquele limiar compra lá.

| Classe | Por percentil | Por mediana (OCDE) |
|---|---|---|
| Muito baixa | 10% mais pobres | < 50% da mediana |
| Baixa | P10–P30 | 50%–75% |
| Média | P30–P70 | 75%–200% |
| Alta | P70–P90 | 200%–300% |
| Muito alta | P90–P99 | > 300% |
| Rica | 1% mais rico | 1% mais rico |

Entre os quantis, a interpolação é log-linear. Acima do P99 usamos uma cauda de Pareto com α = ln(10) / ln(P99/P90), estimado em cada país. A metodologia completa, com validação e limitações, está em [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md) e na aba *Metodologia* do site.

### Alguns resultados (preços de outubro de 2026, PPC, por pessoa)

- No Brasil, a mediana é **R$ 1.726** e o 1% mais rico começa em **R$ 17.671**: 10,2 vezes a mediana. Só 6 dos 148 países com dados confiáveis têm topo mais distante do meio.
- Portugal tem o dobro da mediana brasileira (R$ 3.467), mas o 1% mais rico começa praticamente no mesmo lugar (R$ 16.721). Desigualdade é isso: o topo brasileiro vive como o topo europeu; o meio, não.
- A renda mediana de um americano (R$ 7.338 em poder de compra) colocaria uma pessoa no **percentil 94 do Brasil**.
- Quem está no P90 do Brasil (R$ 5.532) estaria no percentil 36 nos EUA e 80 em Portugal.
- O nível de preços do Brasil é 47% do americano. Por isso, para ser "rico" nos EUA bastam R$ 43 mil em poder de compra, mas seriam necessários R$ 91 mil levados daqui pelo câmbio.

### Limitações

Pesquisas domiciliares subestimam o topo, então o limiar de "rico" é um piso. 83 dos 148 países com pesquisa recente medem consumo, não renda. Os valores são per capita, sem escala de equivalência. A cesta da PPC é a cesta média. No Brasil a pesquisa registra renda bruta; nos países ricos, renda líquida. Para o Brasil, os números do Banco Mundial ficam cerca de 17% acima dos do IBGE (mesma pesquisa, conceito de renda diferente), com a mesma desigualdade. Países sem pesquisa, ou com pesquisa de mais de 10 anos, aparecem marcados como de baixa confiança.

### Rodando localmente

```bash
# Dados (Python 3.11+)
cd pipeline
pip install -e ".[dev]"
pytest                          # testes estatísticos
python -m moneyvalue.build      # baixa as fontes e gera web/public/data/countries.json
python -m moneyvalue.build --offline   # refaz as contas só com o cache em data/raw/

# Site (Node 20+)
cd web
npm install
npm test
npm run dev
```

### Estrutura

```
pipeline/moneyvalue/   coleta (sources/), projeção (nowcast.py), conversões (convert.py),
                       estatística (stats.py), parâmetros do modelo (config.py), build.py
pipeline/tests/        testes de interpolação, cauda de Pareto, conversões e projeção
data/raw/              extratos de cada fonte, versionados
data/thresholds_brl.csv  tabela pronta: limiares por país em R$ (PPC e câmbio)
web/                   site estático (TypeScript + D3), publicado no GitHub Pages
.github/workflows/     CI e atualização diária com deploy
```

---

## English

Money Value converts the income distributions of 218 countries into Brazilian reais, at Brazilian purchasing power and today's prices. For each country it shows where each income class starts. Enter your household income and it shows the percentile and class you would be in, everywhere.

### Features

- **Compare up to 6 countries side by side** on one shared log scale. The number of visible columns follows the screen: 6 on wide monitors, 4–5 on laptops, 3 on tablets and 2 on phones, with sideways scrolling for the rest.
- **See every country at once**: a map and a dot plot with all class thresholds, sortable by median, top 1% threshold, Gini or your own position.
- **Two class definitions**: by percentile (rank) or by multiples of the median (distance from the middle, OECD-style).
- **Two conversions**: purchasing power parity (what money buys) or market exchange rate (how much you would need to bring from Brazil).
- **Shareable links** that keep countries, income, household size and options.

### Data sources

| Data | Source | Frequency |
|---|---|---|
| Per capita income/consumption distribution (31 quantiles per country), Gini, decile shares | [World Bank – Poverty and Inequality Platform](https://pip.worldbank.org), 2021 PPPs | 2–3 releases a year |
| Real income projected to 2026 | PIP's own nowcast | every PIP release |
| Inflation, GDP growth, population, implied PPP | [IMF – World Economic Outlook](https://www.imf.org/external/datamapper) | April and October |
| Monthly IPCA and PTAX dollar rate | [Banco Central do Brasil – SGS](https://dadosabertos.bcb.gov.br) (series 433 and 1) | monthly / daily |
| Market exchange rates for other currencies | [ExchangeRate-API](https://www.exchangerate-api.com) | daily |

**Automatic updates:** a GitHub Action runs every day at 21:23 UTC. It downloads what changed, recomputes, commits the data (git history doubles as data history) and redeploys the site. PIP is downloaded again only when a new release is out. If a source is down, the site uses the last saved extract and says so.

### The method in one formula

```
R$ per person per month = Q_p × (365/12) × PPP_Brazil,2021 × (IPCA today ÷ 2021 average IPCA)
```

`Q_p` is the per capita income below which a share *p* of the country's population lives, in 2021 PPP dollars per day, projected to 2026. The result answers: how many reais, spent in Brazil today, buy what that threshold buys there. Between quantiles we interpolate log-linearly; above P99 we fit a Pareto tail with α = ln(10) / ln(P99/P90) for each country. Full methodology, validation and limitations: [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md).

### Some findings (October 2026 prices, PPP, per person)

- In Brazil the median is **R$ 1,726** and the top 1% starts at **R$ 17,671**, 10.2 times the median. Only 6 of the 148 countries with reliable data have a top further from the middle.
- Portugal's median is twice Brazil's (R$ 3,467), yet its top 1% starts at almost the same level (R$ 16,721). Brazil's top lives like Europe's top; its middle does not.
- The median American income (R$ 7,338 in purchasing power) would put a person at **Brazil's 94th percentile**.
- Brazil's 90th percentile (R$ 5,532) would be the 36th percentile in the US and the 80th in Portugal.
- Brazil's price level is 47% of the US level. Being "rich" in the US takes R$ 43k in purchasing power, but R$ 91k converted at the market rate.

### Limitations

Household surveys understate top incomes, so the "rich" threshold is a floor. 83 of the 148 countries with recent surveys measure consumption, not income. Values are per capita with no equivalence scale. The PPP basket is the average basket. Brazil's survey records gross income; rich countries' figures are net. For Brazil, World Bank figures sit about 17% above IBGE's (same survey, different income concept), with the same inequality. Countries without a survey, or with a survey older than 10 years, are flagged as low confidence.

### Run locally

See the commands in the Portuguese section above: `pipeline/` (Python 3.11+, `pytest`, `python -m moneyvalue.build`) and `web/` (Node 20+, `npm install`, `npm test`, `npm run dev`).

---

Código sob licença MIT. Os dados pertencem às suas fontes: Banco Mundial (CC BY 4.0), FMI, Banco Central do Brasil e ExchangeRate-API.
*Code under the MIT license. Data belong to their sources: World Bank (CC BY 4.0), IMF, Banco Central do Brasil and ExchangeRate-API.*
