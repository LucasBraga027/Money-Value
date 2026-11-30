"""HTTP helper shared by all data sources, with retries and backoff.

Some public APIs sit behind web firewalls that answer bursts of requests
with an HTML error page (HTTP 200 or 5xx). Those answers are treated as
temporary failures and retried with exponential backoff.
"""

import logging
import time

import requests

log = logging.getLogger(__name__)
RETRY_STATUS = {429, 500, 502, 503, 504}

_session = None


def session() -> requests.Session:
    global _session
    if _session is None:
        _session = requests.Session()
        _session.headers["Accept"] = "application/json"
    return _session


def get_json(url: str, params: dict | None = None, timeout: int = 120, pause: float = 0.0,
             attempts: int = 8, backoff: float = 5.0, max_wait: float = 300.0):
    """GET a URL and decode JSON, retrying temporary failures."""
    last_error = None
    for attempt in range(attempts):
        try:
            response = session().get(url, params=params, timeout=timeout)
            if response.status_code in RETRY_STATUS:
                raise RuntimeError(f"HTTP {response.status_code}")
            response.raise_for_status()
            payload = response.json()
            if pause:
                time.sleep(pause)
            return payload
        except requests.HTTPError:
            raise  # 4xx other than 429: not worth retrying
        except (requests.RequestException, ValueError, RuntimeError) as exc:
            last_error = exc
            wait = min(backoff * 2 ** attempt, max_wait)
            log.warning("GET %s failed (%s); retry %s/%s in %.0fs", url, exc, attempt + 1, attempts, wait)
            time.sleep(wait)
    raise RuntimeError(f"GET {url} failed after {attempts} attempts: {last_error}")
