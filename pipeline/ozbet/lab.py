"""MBS 1 sanal laboratuvarı. python -m ozbet.lab [--replay GÜN --folder KLASÖR]"""

from __future__ import annotations
import argparse
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
from dataclasses import replace
import json
import math
from . import config
from .agents import singles
from .agents.forecast import fair_1x2
from .http import PoliteClient
from .sources.open_feeds import read_sources, league, key, game
from .model.uncertainty import League, VERSION, KEYS
from .run import _write
from .model.calibration import calibrated_group


def read(path, default):
    return json.loads(path.read_text("utf-8")) if path.is_file() else default


def local_games(data, day):
    games = []
    for path in sorted((data / "iddaa_archive").glob("????-??.json")):
        for r in read(path, {})["rows"]:
            ko = singles.instant(r.get("ko"))
            if (
                not ko
                or ko.date() >= day
                or not r.get("code")
                or ko.date().isoformat() != r.get("d")
                or not r.get("rsrc")
                or r.get("lg") == "OTHER"
            ):
                continue
            g = game(r["lg"], ko.date(), r["h"], r["a"], r.get("ft"), r["rsrc"], ko)
            recorded = singles.instant(r.get("rts"))
            if g and recorded and recorded > ko and recorded.date() <= day:
                games.append(replace(g, reported=recorded.date()))
    return games


def matches(data, day):
    doc = read(data / f"{day}.json", {})
    rows = doc.get("matches", [])
    counts = Counter(m["id"] for m in rows)
    same = Counter(singles.identity(m) for m in rows)
    for m in rows:
        if (
            m.get("mbs") == 1
            and counts[m["id"]] == same[singles.identity(m)] == 1
            and not m.get("identity_conflict")
            and not m.get("score_conflict")
            and m.get("status") not in singles.VOID
            and singles.projected(m)
        ):
            yield m


def check(m, index):
    ko = singles.instant(m["kickoff"])
    ident = league(m), ko.date(), key(m["home"]["name"]), key(m["away"]["name"])
    rows = index.get(ident, [])
    if not rows:
        return "missing"
    if any(g.ko and ko != g.ko for g in rows):
        return "time"
    if len({g.ft for g in rows}) != 1:
        return "conflict"
    # İki ayrı sağlayıcı da gün ve saati teyit etmeden puanlama yapılmaz.
    if len({g.src.split("/")[0] for g in rows if g.ko}) >= 2:
        return "matched"
    return "candidate"


def models_for(rows, groups, day):
    return {lg: League(groups[lg], day) for lg in {league(m) for m in rows} if lg in groups}


def predict(m, models):
    model = models.get(league(m))
    if model:
        return model.predict(key(m["home"]["name"]), key(m["away"]["name"]), m["id"])


def market(m):
    return {k: round(float(v), 6) for k, v in fair_1x2(m["odds"]).items()}


def paired(items):
    result = {}
    if not items:
        return {"n": 0}
    for row in items:
        row["blend"] = calibrated_group(row["lab"], row["market"], list(KEYS), row.get("league"))
    for name in ("market", "old", "lab", "blend"):
        probs = [(row[name], row["actual"]) for row in items]
        result[name] = {
            "hits": sum(max(KEYS, key=p.get) == k for p, k in probs),
            "brier": round(
                sum(sum((p[t] - (t == k)) ** 2 for t in KEYS) for p, k in probs) / len(items), 6
            ),
            "logloss": round(-sum(math.log(max(1e-12, p[k])) for p, k in probs) / len(items), 6),
        }
    by_day = defaultdict(lambda: [0.0, 0])
    for row in items:
        block = by_day[row.get("day", row.get("kickoff", "")[:10])]

        def loss(k):
            return sum((row[k][t] - (t == row["actual"])) ** 2 for t in KEYS)

        block[0] += loss("blend") - loss("market")
        block[1] += 1
    return {
        "n": len(items),
        **result,
        "days": len(by_day),
        "interval": singles.resample(list(by_day.values()), 10000),
    }


def outcome(m):
    h, a = m["result"]["ft"]
    return "1" if h > a else "X" if h == a else "2"


def audit(data, asof, groups, replay):
    index = defaultdict(list)
    for rows in groups.values():
        for g in rows:
            index[g.identity].append(g)
    counts = Counter()
    items = []
    forward = []
    checks = []
    for offset in range(1, 91):
        d = asof - timedelta(days=offset)
        if offset > 30 and not (data / "lab" / f"{d}.json").exists():
            continue
        rows = list(matches(data, d))
        if offset <= 30:
            ids = {m["id"] for m in rows}
            counts["excluded"] += sum(
                m.get("mbs") == 1
                and not m.get("result")
                and m.get("status") != "live"
                and m["id"] not in ids
                and bool(singles.projected(m))
                for m in read(data / f"{d}.json", {}).get("matches", [])
            )
        saved = read(data / "lab" / f"{d}.json", {})
        models = models_for(rows, groups, d) if replay and offset <= 30 else {}
        for m in rows:
            if m.get("status") == "live":
                continue
            ft = (m.get("result") or {}).get("ft")
            if not singles.valid_ft(ft) or m.get("status") != "finished":
                if offset <= 30:
                    state = check(m, index)
                    counts[state] += 1
                    if state != "missing":
                        checks.append(dict(id=m["id"], state=state))
                continue
            ko = singles.instant(m["kickoff"])
            rec = (saved.get("rows") or {}).get(m["id"])
            if (
                rec
                and saved.get("mode") == "live"
                and saved.get("version") == VERSION
                and singles.instant(rec["at"]) is not None
                and singles.instant(rec["at"]) <= ko - timedelta(minutes=60)
                and rec["kickoff"] == m["kickoff"]
                and rec["code"] == m.get("code")
                and rec["identity"] == list(singles.identity(m))
            ):
                forward.append({**rec, "actual": outcome(m)})
            if not replay or offset > 30:
                continue
            stamps = [
                singles.instant((m.get("provenance", {}).get(n) or {}).get("t")) for n in ("model", "odds")
            ]
            if not all(t and t < ko for t in stamps):
                continue
            p = predict(m, models)
            if p:
                items.append(
                    dict(
                        id=m["id"],
                        day=str(d),
                        league=league(m),
                        actual=outcome(m),
                        market=market(m),
                        old=m["forecast"]["probs"],
                        lab=p["probs"],
                    )
                )
    return dict(checks=checks, counts=dict(counts), forward=paired(forward)), items


def day_file(data, day, groups, observed, replay):
    target = data / "lab" / f"{day}.json"
    existing = read(target, {})
    if existing.get("mode") == "live" and replay:
        raise ValueError("Ön izleme gerçek kayıtların üzerine yazılamaz")
    rows = existing.get("rows", {}) if existing.get("mode") == "live" else {}
    if rows and existing.get("version") != VERSION:
        raise ValueError("Önceki model kayıtlarını ayrı sürüme taşı")
    ms = list(matches(data, day))
    models = models_for(ms, groups, min(observed.date(), day))
    for m in ms:
        mid = m["id"]
        if m.get("result") or m.get("status") != "scheduled" or mid in rows:
            continue
        ko = singles.instant(m["kickoff"])
        if not ko or ko.date() != day:
            continue
        if not replay and (observed > ko - timedelta(minutes=60) or not singles.snapshot(m, observed)):
            continue
        result = predict(m, models)
        if not result:
            continue
        at = observed if replay else datetime.now(config.TZ)
        if not replay and (at.date() != observed.date() or at > ko - timedelta(minutes=60)):
            continue
        rows[mid] = dict(
            odds_at=m.get("provenance", {}).get("odds", {}).get("t"),
            at=at.isoformat(timespec="seconds") if not replay else None,
            league=league(m),
            kickoff=m["kickoff"],
            code=m.get("code"),
            identity=list(singles.identity(m)),
            names=[m["home"]["name"], m["away"]["name"]],
            market=market(m),
            old=m["forecast"]["probs"],
            lab=result["probs"],
            analysis=result,
            blend=calibrated_group(result["probs"], market(m), list(KEYS), league(m)),
        )
    _write(target, dict(version=VERSION, day=str(day), mode="replay" if replay else "live", rows=rows))
    return len(rows)


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("--replay", type=date.fromisoformat)
    parser.add_argument("--folder", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args(argv)
    if args.replay and args.replay > datetime.now(config.TZ).date():
        parser.error("Gelecek tarihe geçmiş sınama yapılamaz")
    if args.folder and not args.replay:
        parser.error("Yerel dosyalar sadece --replay ile")
    now = datetime.now(config.TZ)
    day = args.replay or now.date()
    data = config.DATA_DIR
    ext, health = read_sources(PoliteClient(), day, args.folder)
    groups = defaultdict(list)
    for g in ext + local_games(data, day):
        groups[g.lg].append(g)
    if (
        args.replay
        and (data / "lab/status.json").is_file()
        and read(data / "lab/status.json", {}).get("live")
    ):
        raise ValueError("Geçmiş sınama için ayrı OZBET_DATA_DIR seçin")
    report, items = audit(data, day, groups, bool(args.replay))
    report["live"] = not bool(args.replay)
    if args.replay:
        report["historical"] = paired(items)
        if args.output:
            _write(args.output, items)
    else:
        previous = read(data / "lab" / "status.json", {})
        if previous.get("historical") and previous.get("version") == VERSION:
            report.update(historical=previous["historical"], historic_day=previous["historic_day"])
    days = {}
    for i in range(3):
        d = day + timedelta(days=i)
        if (data / f"{d}.json").exists():
            days[str(d)] = day_file(
                data,
                d,
                groups,
                datetime.combine(day, now.time(), config.TZ) if args.replay else datetime.now(config.TZ),
                bool(args.replay),
            )
    if args.replay:
        report["historic_day"] = str(day)
    report.update(version=VERSION, asof=str(day), health=health, days=days)
    _write(data / "lab" / "status.json", report)
    print(days, report["counts"], report.get("historical"), report["forward"])
    print("Kaynaklar", dict(Counter(g.src for g in ext)))


if __name__ == "__main__":
    main()
