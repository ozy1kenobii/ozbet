"""Maç öncesinde bilinen ek göstergeler. Ana bültenin seçimine dokunmaz."""

from __future__ import annotations
import json
from pathlib import Path
from datetime import date
from math import radians, cos, asin, sin, sqrt
from ..agents import squad
from ..agents.singles import instant, triple, MS
from ..agents.forecast import fair_1x2
from ..sources.open_feeds import key

CITIES = json.loads((Path(__file__).parents[1] / "sources" / "club_cities.json").read_text("utf8"))
SIDES = ("home", "away")


def travel(m):
    """GeoNames şehir merkezleri, gerçek güzergâh veya saha bilgisi değildir."""
    if m.get("neutral") or m.get("neutral_venue"):
        return
    cities = CITIES.get(m["league"].rstrip("0123456789"), {})
    h, a = (cities.get(key(m[t]["name"])) for t in SIDES)
    if not h or not a:
        return
    la, lo, lb, lp = map(radians, (h[1], h[2], a[1], a[2]))
    d = sin((la - lb) / 2) ** 2 + cos(la) * cos(lb) * sin((lo - lp) / 2) ** 2
    return dict(cities=[h[0], a[0]], km=round(12742 * asin(sqrt(min(d, 1)))))


def stamp(m, name, cut):
    dt = instant(((m.get("provenance") or {}).get(name) or {}).get("t"))
    if dt and dt <= cut:
        return dt


def previous(m, cut):
    if not stamp(m, "stats", cut):
        return [None, None]
    result = []
    for side in SIDES:
        try:
            day = date.fromisoformat(m["stats"][side]["last_match_date"])
            delta = (instant(m["kickoff"]).date() - day).days
            result.append(delta if day < cut.date() and 0 < delta <= 45 else None)
        except (KeyError, TypeError, ValueError):
            result.append(None)
    return result


def absences(m, cut):
    """Yalnız sayılar. Haber etiketlerini teyitli kadro gibi kullanma."""
    block = m.get("squad") or {}
    t = stamp(m, "squad", cut)
    if not t or block.get("source") != "transfermarkt" or instant(block.get("fetched_at")) != t:
        return [None, None]
    data = []
    for side in SIDES:
        people = []
        for p in (block.get(side) or {}).get("missing") or []:
            if not p.get("name"):
                continue
            try:
                age = (cut.date() - date.fromisoformat(p.get("since"))).days
                if age < 0:
                    continue
            except (TypeError, ValueError):
                age = None
            people.append({**p, "days_out": age})
        people = squad.dedupe_missing(people)
        if not people:
            data.append(None)
            continue
        own, opp = squad.impact({"missing": people})
        data.append(
            dict(
                n=len(people),
                key=sum(bool(p.get("key")) for p in people),
                recent=sum(p["days_out"] is not None and p["days_out"] <= 7 for p in people),
                impact=round(-own + opp, 6),
            )
        )
    return data


def reference(m, cut):
    s = m.get("sharp") or {}
    dt = stamp(m, "sharp", cut)
    fair = triple(s.get("fair"))
    if (
        not dt
        or dt != instant(s.get("fetched_at"))
        or s.get("notes")
        or s.get("source") not in ("avg", "betfair")
        or not fair
        or min(fair.values()) <= 0
    ):
        return
    return dict(t=dt.isoformat(), source=s["source"], p=fair)


def path(m, cut):
    by_time = {}
    clashes = set()
    for r in m.get("odds_history") or []:
        dt = instant(r.get("t"))
        odds = triple(r, True)
        if not dt or dt > cut or not odds:
            continue
        if dt in by_time and by_time[dt] != odds:
            clashes.add(dt)
        by_time[dt] = odds
    rows = []
    for dt in sorted(by_time.keys() - clashes):
        odds = by_time[dt]
        if rows and rows[-1]["odds"] == odds:
            continue
        rows.append(dict(t=dt.isoformat(), odds=odds))
    return rows


def extract(m, cut):
    ko = instant(m["kickoff"])
    if not ko or cut >= ko:
        raise ValueError("Geçersiz karar zamanı")
    return dict(
        rest=previous(m, cut),
        travel=travel(m),
        squad=absences(m, cut),
        path=path(m, cut),
        ref=reference(m, cut),
    )


def signals(ctx, market):
    """Üç sonucun log olasılıklarına eklenebilecek, ölçeklenmiş yönler."""
    factors = {}

    def direction(d):
        return [d, 0.0, -d]

    h, a = ctx["rest"]
    if h and a:
        factors["rest"] = direction((min(h, 7) - min(a, 7)) / 4)
    if ctx["travel"]:
        factors["travel"] = direction(min(ctx["travel"]["km"], 1500) / 1000)
    h, a = ctx["squad"]
    if h and a:
        factors["squad"] = direction((a["impact"] - h["impact"]) * 10)
    if len(ctx["path"]) >= 2:
        p, q = (fair_1x2(ctx["path"][i]["odds"]) for i in (0, -1))
        factors["move"] = [max(-2, min(2, 10 * (q[k] - p[k]))) for k in MS]
    if ctx["ref"]:
        factors["ref"] = [max(-2, min(2, 10 * (ctx["ref"]["p"][k] - market[k]))) for k in MS]
    return factors
