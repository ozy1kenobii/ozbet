"""REV05. python -m ozbet.context_run. Kalıcı laboratuvar tahminlerini hiçbir zaman değiştirmez."""

from __future__ import annotations
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
import argparse, json
from pathlib import Path
from . import config, lab
from .agents.singles import instant, identity, valid_ft
from .model.context import extract, signals, reference
from .model.walkforward import train, validate, adjust, measure
from .run import _write

VERSION = "context-v1"


def recorded(data):
    out = defaultdict(list)
    for f in sorted((data / "iddaa_archive").glob("????-??.json")):
        for r in lab.read(f, {})["rows"]:
            if valid_ft(r.get("ft")) and instant(r.get("rts")):
                out[r["id"]].append(r)
    return out


def available(m, archive):
    rows = archive.get(m["id"], [])
    if len(rows) != 1:
        return
    r = rows[0]
    at = instant(r.get("rts"))
    ko = instant(m["kickoff"])
    if (
        not at
        or at < ko + timedelta(hours=1, minutes=45)
        or instant(r["ko"]) != ko
        or m.get("code") != r.get("code")
        or m["league"] != r.get("lg")
        or r["ft"] != m["result"]["ft"]
    ):
        return
    return str(at.date())


def seed(data, items, archive):
    by_day = defaultdict(list)
    for r in items:
        by_day[r["day"]].append(r)
    rows = []
    seen = set()
    for d, group in sorted(by_day.items()):
        matches = {m["id"]: m for m in lab.matches(data, date.fromisoformat(d))}
        for r in group:
            m = matches.get(r["id"])
            if (
                not m
                or m["id"] in seen
                or m["league"] != r.get("league")
                or m["status"] != "finished"
                or lab.outcome(m) != r["actual"]
                or r["old"] != m["forecast"]["probs"]
                or r["market"] != lab.market(m)
            ):
                continue
            t = instant(m["provenance"]["model"]["t"])
            if not instant(m["provenance"]["odds"]["t"]):
                continue
            if not t or t >= instant(m["kickoff"]) or instant(m["provenance"]["odds"]["t"]) > t:
                continue
            ctx = extract(m, t)
            rows.append(
                dict(
                    id=m["id"],
                    day=d,
                    league=m["league"],
                    blend=r["blend"],
                    actual=r["actual"],
                    available=available(m, archive),
                    features=signals(ctx, r["market"]),
                )
            )
            seen.add(m["id"])
    return rows


def keep_reference(samples, ref):
    if not ref:
        return
    if samples and instant(ref["t"]) <= instant(samples[-1]["t"]):
        return
    samples.append(ref)


def observe(data, day, now, models):
    book = lab.read(data / "lab" / f"{day}.json", {})
    target = data / "context" / f"{day}.json"
    doc = lab.read(target, dict(day=str(day), version=VERSION, rows={}))
    if doc["version"] != VERSION or doc["day"] != str(day):
        raise ValueError("Uyumsuz deney kaydı")
    if book.get("mode") != "live":
        return doc
    for m in lab.matches(data, day):
        mid = m["id"]
        base = book["rows"].get(mid)
        ko = instant(m["kickoff"])
        if (
            not base
            or not ko
            or now >= ko
            or m.get("result")
            or m["status"] != "scheduled"
            or base["identity"] != list(identity(m))
            or base["kickoff"] != m["kickoff"]
            or base["code"] != m.get("code")
        ):
            continue
        at = instant(base["at"])
        if not at or at > now or at > ko - timedelta(minutes=60):
            continue
        existing = doc["rows"].get(mid)
        if existing is None:
            ctx = extract(m, at)
            factors = signals(ctx, base["market"])
            trial = None
            if now <= ko - timedelta(minutes=60):
                trial = adjust(dict(blend=base["blend"], league=m["league"], features=factors), models)
            existing = dict(
                base_at=base["at"],
                created=now.isoformat(timespec="seconds"),
                cutoff=at.isoformat(),
                context=ctx,
                features=factors,
                trial=trial,
                refs=[],
            )
            doc["rows"][mid] = existing
        if (
            existing["base_at"] == base["at"]
            and existing.get("trial")
            and not existing["trial"].get("used")
        ):
            raise ValueError("Geçersiz deney kaydı")
        if existing["base_at"] == base["at"]:
            keep_reference(existing["refs"], reference(m, now))
    _write(target, doc)
    return doc


def completed(data, day, archive):
    for path in sorted((data / "context").glob("????-??-??.json")):
        d = date.fromisoformat(path.stem)
        if not day - timedelta(days=180) <= d < day:
            continue
        doc = lab.read(path, {})
        book = lab.read(data / "lab" / path.name, {})
        if doc.get("version") != VERSION or book.get("mode") != "live":
            continue
        for m in lab.matches(data, d):
            row = doc["rows"].get(m["id"])
            first = book["rows"].get(m["id"])
            if (
                not row
                or not first
                or m["status"] != "finished"
                or not valid_ft((m.get("result") or {}).get("ft"))
            ):
                continue
            ko = instant(m["kickoff"])
            if (
                first["code"] != m.get("code")
                or first["identity"] != list(identity(m))
                or first["kickoff"] != m["kickoff"]
                or row["base_at"] != first["at"]
                or not instant(first["at"]) <= instant(row["created"]) <= ko - timedelta(minutes=60)
            ):
                continue
            yield dict(
                day=str(d),
                id=m["id"],
                league=m["league"],
                blend=first["blend"],
                features=row["features"],
                available=available(m, archive),
                actual=lab.outcome(m),
                trial=row["trial"],
            )


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=Path)
    args = ap.parse_args(argv)
    data = config.DATA_DIR
    now = datetime.now(config.TZ)
    day = now.date()
    archive = recorded(data)
    seed_path = data / "context" / "training.json"
    if args.seed:
        rows = seed(data, json.loads(args.seed.read_text(encoding="utf8")), archive)
        if not rows:
            raise ValueError("Uyumlu arşiv örneği bulunamadı")
        if seed_path.exists() and lab.read(seed_path, []) != rows:
            raise ValueError("İlk deney kümesi korunuyor")
        _write(seed_path, rows)
    rows = lab.read(seed_path, [])
    if len({r["id"] for r in rows}) != len(rows):
        raise ValueError("Tekrarlanan eğitim kaydı")
    done = list(completed(data, day, archive))
    seen = {r["id"] for r in rows}
    train_rows = rows + [r for r in done if r["id"] not in seen]
    models = train(train_rows, str(day))
    status = lab.read(data / "lab" / "status.json", {})
    if status.get("live") is not True:
        raise ValueError("Günlük laboratuvar çıktısı gerekli")
    docs = {}
    for d in status["days"]:
        if date.fromisoformat(d) >= day:
            docs[d] = observe(data, date.fromisoformat(d), datetime.now(config.TZ), models)
    status["research"] = dict(
        version=VERSION,
        history=validate(rows),
        sample=len(rows),
        training=sum(
            bool(r.get("available") and r["available"] < str(day) and r["day"] < str(day))
            for r in train_rows
        ),
        models=models,
        forward=measure([(r, r["trial"]["p"]) for r in done if r["trial"]]),
        coverage=dict(Counter(k for r in rows for k in r["features"])),
    )
    _write(data / "lab" / "status.json", status)
    print("archive", len(rows), "training", status["research"]["training"], status["research"]["coverage"])
    for k, v in status["research"]["history"].items():
        if k != "by_league":
            print(k, v)
    for d, doc in docs.items():
        print(
            d,
            len(doc["rows"]),
            sum(bool(r["trial"]) for r in doc["rows"].values()),
            Counter(k for r in doc["rows"].values() for k in r["features"]),
        )


if __name__ == "__main__":
    main()
