"""Daily market exchange rates against the US dollar (open.er-api.com)."""

from datetime import datetime, timezone

from ..http import get_json

URL = "https://open.er-api.com/v6/latest/USD"


def usd_rates() -> tuple[str, dict[str, float]]:
    """Return (update date ISO, {currency: units per USD})."""
    payload = get_json(URL)
    if payload.get("result") != "success":
        raise RuntimeError(f"Exchange-rate API error: {payload.get('error-type')}")
    updated = datetime.fromtimestamp(payload["time_last_update_unix"], tz=timezone.utc)
    return updated.date().isoformat(), {k: float(v) for k, v in payload["rates"].items()}
