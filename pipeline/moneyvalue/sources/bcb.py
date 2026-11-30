"""Banco Central do Brasil, SGS time series: IPCA (433) and PTAX USD sell rate (1)."""

from datetime import date, datetime

from ..http import get_json

SGS = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.{code}/dados"
IPCA_MONTHLY = 433
PTAX_USD_SELL = 1


def _parse(rows):
    return [(datetime.strptime(r["data"], "%d/%m/%Y").date(), float(r["valor"])) for r in rows]


def ipca_monthly(start: date = date(2021, 1, 1)) -> list[tuple[date, float]]:
    """Monthly IPCA changes in percent, from `start` to the latest release."""
    rows = get_json(
        SGS.format(code=IPCA_MONTHLY),
        params={"formato": "json", "dataInicial": start.strftime("%d/%m/%Y")},
    )
    return _parse(rows)


def ptax_latest() -> tuple[date, float]:
    """Latest PTAX sell rate, in BRL per USD."""
    rows = get_json(SGS.format(code=PTAX_USD_SELL) + "/ultimos/1", params={"formato": "json"})
    return _parse(rows)[-1]
