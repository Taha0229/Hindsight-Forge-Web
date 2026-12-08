"""Post to a Discord channel when someone opens the site.

The page pings /api/visit once per browser session. The webhook URL stays here on the server: a URL
in the page would let anyone who reads it post to the channel.
"""

import json
import os
import re
import threading
import time
import urllib.request
from urllib.parse import urlparse

WEBHOOK_URL = os.getenv("DISCORD_WEBHOOK_URL", "")
QUIET_SECONDS = 30 * 60  # one message per visitor per half hour, however often they reload
HOURLY_CAP = 30  # and never more than this many an hour
BOT_WORDS = ("bot", "crawl", "spider", "slurp", "preview", "headless", "lighthouse")

_last_seen: dict[str, float] = {}
_sent: list[float] = []
_lock = threading.Lock()


def should_notify(visitor: str, user_agent: str) -> bool:
    """Whether this visit deserves a message: not a bot, not a repeat, and under the hourly cap."""
    if not WEBHOOK_URL or any(word in user_agent.lower() for word in BOT_WORDS):
        return False
    now = time.time()
    with _lock:
        if now - _last_seen.get(visitor, 0.0) < QUIET_SECONDS:
            return False
        _sent[:] = [t for t in _sent if now - t < 3600]
        if len(_sent) >= HOURLY_CAP:
            return False
        if len(_last_seen) > 1000:
            for key in [k for k, t in _last_seen.items() if now - t >= QUIET_SECONDS]:
                del _last_seen[key]
        _last_seen[visitor] = now
        _sent.append(now)
    return True


def visit_message(referrer: str, user_agent: str, own_host: str) -> str:
    """'Someone opened Hindsight Forge from <site>, on a <device>.' The referrer comes from the visitor,
    so only its hostname is kept, stripped to the characters a hostname has."""
    host = re.sub(r"[^a-z0-9.\-]", "", (urlparse(referrer).hostname or "").lower())[:80]
    source = host if host and host != own_host.split(":")[0].lower() else "a direct link"
    device = "phone" if "mobi" in user_agent.lower() else "computer"
    return f"Someone opened Hindsight Forge from {source}, on a {device}."


def send(text: str) -> None:
    """Post the message; a failure is logged and otherwise ignored."""
    body = json.dumps({"content": text, "allowed_mentions": {"parse": []}}).encode()
    # Discord refuses Python's default User-Agent, so name the client.
    request = urllib.request.Request(WEBHOOK_URL, data=body, method="POST",
                                     headers={"Content-Type": "application/json",
                                              "User-Agent": "hindsight-forge-site/1.0"})
    try:
        urllib.request.urlopen(request, timeout=10).close()
    except Exception as error:  # noqa: BLE001 - a missed notification must never break the page
        print(f"visit notification failed: {error}", flush=True)
