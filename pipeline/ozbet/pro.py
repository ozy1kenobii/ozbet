"""OZBET REV12. Independent experiment with immutable pre-match observations."""

import argparse
from .agents.forecast import fair_1x2
from pathlib import Path
from collections import defaultdict, Counter
from datetime import date, datetime, timedelta
import numpy as np
from . import config, lab
from .archive12 import load, canonical, RES
from .agents.singles import instant, identity, valid_ft, triple
from .model.scenario12 import scenarios, details, external
from .model.season12 import evaluate, metrics, score
from .sources.open_feeds import read_sources, key
from .http import PoliteClient
from .run import _write

VERSION = "12.0"


def recent(games, day):
    pool = defaultdict(set)
    for g in games:
        if not date(2026, 7, 1) <= g.day < day or (g.reported and g.reported >= day):
            continue
        k = (str(g.day), g.lg, canonical(g.lg, g.home), canonical(g.lg, g.away))
        if k[2] and k[3] and k[2] != k[3]:
            pool[k].add(g.ft)
    # Reject ambiguous aliases or conflicting feeds rather than choosing one.
    counts = Counter((d, l, t) for d, l, h, a in pool for t in (h, a))
    out = sorted(
        [d, l, h, a, *next(iter(scores))]
        for (d, l, h, a), scores in pool.items()
        if len(scores) == 1 and counts[d, l, h] == counts[d, l, a] == 1
    )
    return out, len(pool) - len(out)


def match_ok(m, r):
    return bool(
        r
        and m.get("code")
        and r.get("identity") == list(identity(m))
        and r.get("code") == m["code"]
        and r.get("kickoff") == m["kickoff"]
    )


def vector(d):
    return [d[k] for k in "1X2"] if isinstance(d, dict) and triple(d) else None


def decision(m, at, now, form, errors, spread):
    ko = instant(m["kickoff"])
    t = instant(at)
    reasons = []
    if not ko or m.get("result") or m.get("status") != "scheduled" or now > ko - timedelta(minutes=60):
        reasons.append("Maç öncesi kayıt süresi kapalı")
    if not t or not timedelta(0) <= now - t <= timedelta(hours=2):
        reasons.append("Güncel oran yok")
    if not triple(m.get("odds"), odds=True):
        reasons.append("Eksik 1X2 oranı")
    if min(form) < 6:
        reasons.append("Yakın dönem örneği az")
    if errors:
        reasons.append("Model eksik")
    if spread > 0.30:
        reasons.append("Modeller arasında yüksek fark")
    return reasons


def record(m, b, ctx, fixture, models, x, events, source, now, errors):
    market = vector(b.get("market"))
    if market is None:
        return
    p = models["Birleşik"]
    f = 0 if market[0] >= market[2] else 2
    a = b["analysis"]
    lam = a["goals"]
    obs = (m.get("provenance") or {}).get("odds", {}).get("t")
    values = np.array([v for k, v in models.items() if k not in ("Lig", "Birleşik")])
    spread = float(np.ptp(values, axis=0).max())
    form = [int(x[13]), int(x[23])]
    reasons = decision(m, obs, now, form, errors, spread)
    data = external(m, source, now)
    ref = (ctx.get("context") or {}).get("ref")
    if ref and (not instant(ref.get("t")) or instant(ref["t"]) > now or not vector(ref.get("p"))):
        ref = None
    c = details(m, fixture, events, data)
    odds = triple(m.get("odds"), odds=True)
    return dict(
        id=m["id"],
        identity=b["identity"],
        kickoff=b["kickoff"],
        names=b["names"],
        league=b["league"],
        code=b["code"],
        created=now.isoformat(timespec="seconds"),
        oddsAt=obs,
        baseAt=b["at"],
        models=models,
        market=market,
        ref=ref,
        form=form,
        opponent=[round(float(x[i]), 3) for i in (9, 19)],
        odds=[odds[k] for k in "1X2"] if odds else None,
        fav=f,
        fail=round(1 - p[f], 6),
        spread=round(spread, 5),
        lo=values.min(0).tolist(),
        hi=values.max(0).tolist(),
        drawGap=round(p[1] - market[1], 6),
        reasons=reasons,
        info=c,
        goals=lam,
        scenarios=scenarios(*lam, f),
    )


def freeze(locked, row):
    if row and not row["reasons"] and row["id"] not in locked:
        # Pair with the odds recorded now, never with the historical opening quote.
        prob = fair_1x2(dict(zip("1X2", row["odds"], strict=True)))
        locked[row["id"]] = {
            k: row[k] for k in ["identity", "code", "kickoff", "created", "oddsAt", "models", "odds"]
        } | dict(market=vector(prob))


def reweight(report, models, forward):
    # A maximum quarter of future weight can transfer towards the live leaderboard.
    # Keep a 500-match prior and prevent a short streak replacing the original research model.
    names = list(report["weights"])
    n = forward["n"]
    if n < 100 or not all(k in forward for k in names):
        return
    base = np.array(list(report["weights"].values()))
    loss = np.array([forward[k]["brier"] for k in names])
    share = min(0.25, n / (n + 500))
    adapt = np.exp(-35 * (loss - loss.min()))
    W = (1 - share) * base / base.sum() + share * adapt / adapt.sum()
    for row in models:
        row["Birleşik"] = (W @ np.array([row[k] for k in names])).round(6).tolist()
    report["weights"] = dict(zip(names, W.round(6).tolist()))
    report["adaptiveShare"] = round(share, 6)


def unique_matches(data, day):
    rows = [m for m in lab.matches(data, day) if m.get("code")]

    def fingerprint(m):
        return (m["league"], *(canonical(m["league"], key(m[side]["name"])) for side in ("home", "away")))

    games = Counter(map(fingerprint, rows))
    codes = Counter(m["code"] for m in rows)
    return [m for m in rows if games[fingerprint(m)] == 1 and codes[m["code"]] == 1]


def graded(data, today):
    done = []
    pending = 0
    for path in sorted((data / "pro" / "locked").glob("????-??-??.json")):
        if path.stem >= str(today):
            continue
        doc = lab.read(path, {})
        if doc.get("version") != VERSION:
            continue
        ms = {m["id"]: m for m in unique_matches(data, date.fromisoformat(path.stem))}
        for mid, row in doc["rows"].items():
            m = ms.get(mid)
            at = instant(row.get("created"))
            ko = instant(row.get("kickoff"))
            o = instant(row.get("oddsAt"))
            if not (
                m
                and match_ok(m, row)
                and m["status"] == "finished"
                and valid_ft((m.get("result") or {}).get("ft"))
                and o
                and at
                and ko
                and at - timedelta(hours=2) <= o <= at <= ko - timedelta(minutes=60)
            ):
                pending += 1
                continue
            done.append((row, "1X2".index(lab.outcome(m))))
    report = dict(n=len(done), unscored=pending)
    if not done:
        return report
    y = np.array([r[1] for r in done])
    market = np.array([r[0]["market"] for r in done])
    prices = np.array([r[0]["odds"] for r in done])
    for name in ["Piyasa", *done[0][0]["models"]]:
        q = market if name == "Piyasa" else np.array([r[0]["models"][name] for r in done])
        top = q.argmax(1)
        report[name] = metrics(q, y) | dict(
            net=round(float((prices[np.arange(len(y)), top] * (top == y) - 1).sum()), 3),
            delta=round(float((score(q, y) - score(market, y)).mean()), 6),
        )
    return report


def run(data, folder=None):
    now = datetime.now(config.TZ)
    today = now.date()
    if today < date(2026, 7, 1):
        raise ValueError("Historical replay disabled")
    archive = load()
    ext, health = read_sources(PoliteClient(), today, folder)
    extra, rejected = recent(ext + lab.local_games(data, today), today)
    status = lab.read(data / "lab" / "status.json", {})
    if status.get("live") is not True:
        raise ValueError("Live laboratory required")
    batches = {}
    prepared = []
    for day in sorted(status["days"]):
        if day < str(today):
            continue
        path = f"{day}.json"
        base = lab.read(data / "lab" / path, {})
        if base.get("mode") != "live" or base.get("day") != day:
            continue
        details_doc = lab.read(data / "context" / path, {}).get("rows", {})
        manual = lab.read(data.parent / "inputs" / path, {})
        if not isinstance(manual, dict):
            manual = {}
        batches[day] = {}
        for m in unique_matches(data, date.fromisoformat(day)):
            mid = m["id"]
            b = base["rows"].get(mid)
            if (
                not match_ok(m, b)
                or not instant(b.get("at"))
                or instant(b["at"]) > now
                or not instant(b["kickoff"])
                or instant(b["at"]) >= instant(b["kickoff"])
            ):
                continue
            ctx = details_doc.get(mid, {})
            if ctx.get("base_at") != b["at"]:
                ctx = {}
            lg = b["league"]
            fixture = (day, lg, *(canonical(lg, key(name)) for name in b["names"]))
            prepared.append((m, b, ctx, fixture, manual.get(mid)))
    report, models, features = evaluate(archive["rows"], extra, [v[3] for v in prepared])
    forward = graded(data, today)
    reweight(report, models, forward)
    if not batches:
        print("REV12 • aktif gün yok")
    start = datetime.now(config.TZ)
    if start.date() != today:
        raise RuntimeError("Day changed")
    for (m, b, ctx, fixture, src), pred, x in zip(prepared, models, features, strict=True):
        if instant(m["kickoff"]) <= start or m.get("result") or m.get("status") != "scheduled":
            continue
        row = record(m, b, ctx, fixture, pred, x, archive["events"], src, start, report["errors"])
        if row:
            batches[fixture[0]][m["id"]] = row
    dest = data / "pro"
    locked = 0
    for day, rows in batches.items():
        p = dest / "locked" / f"{day}.json"
        log = lab.read(p, dict(version=VERSION, day=day, rows={}))
        if log["version"] != VERSION or log["day"] != day:
            raise ValueError("Ledger mismatch")
        for row in rows.values():
            freeze(log["rows"], row)
        old = lab.read(dest / f"{day}.json", {})
        if old.get("version") == VERSION:
            for k, prior in old["rows"].items():
                if k not in rows and instant(prior["kickoff"]) <= start:
                    prior["reasons"] = list(
                        dict.fromkeys(prior["reasons"] + ["Maç öncesi kayıt süresi kapalı"])
                    )
                    rows[k] = prior
        if log["rows"]:
            _write(p, log)
        locked += len(log["rows"])
        _write(dest / f"{day}.json", dict(version=VERSION, day=day, rows=rows))
    report.update(
        version=VERSION,
        created=start.isoformat(timespec="seconds"),
        days={k: len(v) for k, v in batches.items()},
        health=health,
        events=len(archive["events"]),
        excluded=rejected,
        locked=locked,
        forward=forward,
        previous=lab.read(RES / "diagnosis.json", {}),
        replay=lab.read(RES / "replay.json", {}),
    )
    _write(dest / "status.json", report)
    print(
        "REV12",
        report["days"],
        report["results"]["Birleşik"],
        "excluded",
        rejected,
        "extra",
        len(extra),
        "locked",
        locked,
        report["errors"],
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--folder", type=Path)
    run(config.DATA_DIR, parser.parse_args().folder)
