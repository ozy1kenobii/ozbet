"""Minute-by-minute Markov transitions. Stress coefficients are hypotheses, not fitted effects."""

import numpy as np
from collections import Counter
from datetime import date
from unicodedata import normalize
from urllib.parse import urlparse
from ..agents.singles import instant, identity, triple


def scenarios(home, away, fav):
    if not all(0.01 <= x <= 10 for x in (home, away)) or fav not in (0, 2):
        raise ValueError("Invalid rates or side")
    # score difference is home minus away. Axis spans every attainable state.
    f = 1 if fav == 0 else -1
    cases = [
        ("Başlangıç", 0, 0, 1, 1),
        ("Favori önde", 20, f, 1, 1),
        ("Rakip önde", 20, -f, 1, 1),
        ("Devre 0–0", 45, 0, 1, 1),
        ("Ev kırmızı kart", 20, 0, 0.62, 1.32),
        ("Konuk kırmızı kart", 20, 0, 1.32, 0.62),
        ("Ev golcüsü yok", 0, 0, 0.80, 1),
        ("Konuk golcüsü yok", 0, 0, 1, 0.80),
        ("Yoğun yağış", 0, 0, 0.87, 0.87),
        ("Ev yorgun", 60, 0, 0.84, 1.1),
        ("Konuk yorgun", 60, 0, 1.1, 0.84),
        ("Favori skoru koruyor", 75, f, 0.7 if f == 1 else 1.18, 1.18 if f == 1 else 0.7),
        ("Ev yüksek pres", 0, 0, 1.16, 1.12),
        ("Konuk kontra", 0, 0, 0.92, 1.14),
    ]
    start, diff, h, a = np.array([v[1:] for v in cases]).T
    grid = np.arange(-91, 92)
    z = np.zeros((len(cases), len(grid)))
    z[np.arange(len(cases)), 91 + diff.astype(int)] = 1
    # Piecewise hazards increase in the second half. One scoring event at most per minute.
    for t in range(90):
        mult = (0.9 if t < 45 else 1.1) / 90
        x = (home * h * (start <= t) * mult)[:, None] * np.where(
            grid > 0, 0.91, np.where(grid < 0, 1.10, 1)
        )
        y = (away * a * (start <= t) * mult)[:, None] * np.where(
            grid < 0, 0.91, np.where(grid > 0, 1.10, 1)
        )
        z = z * (1 - x - y) + np.roll(z * x, 1, axis=1) + np.roll(z * y, -1, axis=1)
    out = np.column_stack((z[:, 92:].sum(1), z[:, 91], z[:, :91].sum(1)))
    assert np.allclose(out.sum(1), 1) and out.min() >= 0
    return [
        dict(label=c[0], minute=c[1], diff=c[2], rates=c[3:], p=p.round(6).tolist())
        for c, p in zip(cases, out)
    ]


def clean(name):
    return " ".join(
        "".join(c for c in normalize("NFKD", name.casefold()) if not 768 <= ord(c) <= 879)
        .replace(".", " ")
        .split()
    )


def external(m, src, now):
    """User-verified, licensed inputs only. Do not fetch links or combine unlike samples."""
    if (
        not isinstance(src, dict)
        or src.get("permitted") is not True
        or src.get("identity") != list(identity(m))
        or src.get("code") != m.get("code")
        or src.get("kickoff") != m["kickoff"]
    ):
        return {}
    t = instant(src.get("at"))
    ko = instant(m["kickoff"])
    try:
        url = urlparse(src.get("source", ""))
    except (ValueError, AttributeError, TypeError):
        return {}
    if (
        not ko
        or not t
        or not (t <= now < ko)
        or (now - t).total_seconds() > 7200
        or url.scheme != "https"
        or not url.hostname
        or url.username
    ):
        return {}
    out = dict(source=url.hostname, at=src["at"])
    c = src.get("crowd")
    if (
        isinstance(c, dict)
        and c.get("unit") == "tickets"
        and type(c.get("n")) == int
        and c["n"] > 0
        and isinstance(c.get("region"), str)
        and c["region"].strip()
        and isinstance(c.get("p"), dict)
        and triple(c["p"])
    ):
        out["crowd"] = dict(n=c["n"], region=c["region"], p=[c["p"][s] for s in "1X2"])
    for k in ["home", "away"]:
        side = src.get(k)
        if not isinstance(side, dict):
            continue
        s = {}
        xi = side.get("xi")
        if (
            side.get("confirmed") is True
            and isinstance(xi, list)
            and len(xi) == 11
            and all(isinstance(x, str) and x.strip() for x in xi)
            and len(set(map(clean, xi))) == 11
        ):
            s["xi"] = xi
        try:
            since = date.fromisoformat(side.get("coachSince"))
            if since <= t.date():
                s["coachDays"] = (now.date() - since).days
        except (TypeError, ValueError):
            pass
        for field in ("pressures90", "counters90"):
            v = side.get(field)
            if type(v) in (int, float) and 0 <= v <= 1000:
                s[field] = v
        for field in ("leaderPoints", "safePoints"):
            v = side.get(field)
            if type(v) == int and 0 <= v <= 200:
                s[field] = v
        if s:
            out[k] = s
    return out


def referee_history(rows, name, day):
    if not name:
        return {}
    distinct = {}
    for r in rows:
        d = str(r.get("date", ""))[:10]
        if not d or d >= str(day) or clean(r.get("referee") or "") != clean(name):
            continue
        values = [r.get("hf"), r.get("af")]
        if all(type(v) in (float, int) and 0 <= v <= 100 for v in values):
            distinct[d, r.get("home"), r.get("away")] = sum(values)
    return dict(n=len(distinct), mean=round(float(np.mean(list(distinct.values()))), 2)) if distinct else {}


def details(m, fixture, events, src):
    d, lg, h, a = fixture
    history = [e for e in events if e[1] == lg and e[0] < d]
    ref = m.get("referee") or ""
    refs = {e[4] for e in history if e[4]}
    found = [
        s for s in refs if clean(ref) in (clean(s), clean(s)[0] + " " + " ".join(clean(s).split()[1:]))
    ]
    official = dict(name=ref, fouls=m.get("ref_fouls"))
    if len(found) == 1:
        v = [e for e in history if e[4] == found[0] and e[5] is not None]
        if v:
            official.update(
                full=found[0],
                n=len(v),
                cards=round(sum(e[5] for e in v) / len(v), 2),
                pen=round(sum(e[6] for e in v) / len(v), 2),
            )
    sides = []
    for i, (side, k) in enumerate(zip(("home", "away"), (h, a))):
        missing = ((m.get("squad") or {}).get(side) or {}).get("missing") or []
        profile = src.get(side, {})
        table = (m.get("table") or {}).get(side) or {}
        s = dict(
            missing=[x["name"] for x in missing if x.get("name")],
            key=sum(bool(x.get("key")) for x in missing),
            pos=table.get("pos"),
            pts=table.get("pts"),
            **profile,
        )
        if type(s["pts"]) == int:
            for field in ("leaderPoints", "safePoints"):
                if field in s:
                    s[field + "Gap"] = [s["pts"] + points - s[field] for points in (3, 1, 0)]
        starts = Counter()
        goals = Counter()
        n = 0
        for e in history:
            if k not in e[2:4]:
                continue
            j = int(e[3] == k)
            n += 1
            starts.update(map(clean, e[7][j]))
            goals.update(map(clean, e[8][j]))
        if n:
            s.update(
                n=n,
                leaders=[dict(name=name, goals=g, starts=starts[name]) for name, g in goals.most_common(3)],
                missingGoals=sum(goals[p] for p in set(map(clean, s["missing"]))),
            )
            if s.get("xi"):
                s["starts"] = sum(starts[clean(p)] for p in s["xi"])
                s["known"] = sum(clean(p) in starts for p in s["xi"])
        sides.append(s)
    return dict(
        official=official,
        sides=sides,
        external=src.get("source"),
        crowd=src.get("crowd"),
        externalAt=src.get("at"),
    )
