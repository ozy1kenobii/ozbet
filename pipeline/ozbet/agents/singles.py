"""MBS 1 MS kaydı. İlk görüntü ve revizyonları sonuçlardan ayrı tutar.

Veri kaynağı OZBET gün dosyaları ve akışın zaten okuduğu maç geçmişidir.
Tarihsel belgelerden geriye dönük zaman damgası üretilmez.
"""
from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
import json
import math
from pathlib import Path
import random

from .. import config
from ..teams import team_key

VERSION = "ms-logit-v1"
MS = ("1", "X", "2")
VOID = {"cancelled", "canceled", "postponed", "abandoned", "void"}
WINDOW = 30


def instant(value):
    try:
        t = datetime.fromisoformat(value)
        return t.astimezone(config.TZ) if t.utcoffset() is not None else None
    except (ValueError, TypeError):
        return None


def valid_ft(pair):
    return (isinstance(pair, (list, tuple)) and len(pair) == 2 and
            all(type(x) is int and 0 <= x <= 99 for x in pair))


def triple(values, odds=False):
    d = {k: (values or {}).get(k) for k in MS}
    if not all(type(x) in (float, int) and math.isfinite(x) for x in d.values()):
        return None
    if odds:
        return d if min(d.values()) > 1 else None
    return d if min(d.values()) >= 0 and max(d.values()) <= 1 and abs(sum(d.values()) - 1) < .001 else None


def identity(m):
    ko = instant(m.get("kickoff"))
    lg = m.get("league")
    if lg == "OTHER":
        lg = (m.get("league_name") or "").strip().casefold()
    return (str(ko.date()) if ko else "", lg, team_key(m["home"]["name"]), team_key(m["away"]["name"]))


def history_index(hist):
    """Aynı lig, aynı yerel gün, iki takım ve yön. Çelişen skorlar birbirini ezmez."""
    out = defaultdict(dict)
    for league, rows in hist.items():
        for r in rows:
            key = (str(r["date"]), league, team_key(r["home"]), team_key(r["away"]))
            ft, ht = [r.get("hg"), r.get("ag")], [r.get("hthg"), r.get("htag")]
            if valid_ft(ft):
                out[key][tuple(ft)] = {"ft": ft, "ht": ht if valid_ft(ht) else None,
                                       "source": r.get("src") or "lig geçmişi"}
    return out


def reconcile(m, index, now):
    """Eksik skorları yalnız kesin eşleşmeyle tamamla. Çelişkide eski sonucu sakla."""
    ko = instant(m.get("kickoff"))
    if (not ko or now < ko + timedelta(minutes=120) or m.get("status") in VOID
            or m.get("identity_conflict") or m.get("status")=="live"):
        return
    key = identity(m)
    if not all(key) or key[2] == key[3] or m.get("league") == "OTHER":
        return
    candidates = index.get(key, {})
    existing = (m.get("result") or {}).get("ft")
    if len(candidates) > 1 or (candidates and existing is not None and
                               (not valid_ft(existing) or tuple(existing) not in candidates)):
        m["score_conflict"] = True
    elif candidates and not existing and not m.get("score_conflict"):
        r = next(iter(candidates.values()))
        m["result"] = {"ft": r["ft"], "ht": r["ht"]}
        m["status"] = "finished"
        m.setdefault("provenance", {})["score"] = {"source": r["source"], "t": now.isoformat(timespec="seconds")}


def projected(m):
    f = m.get("forecast") or {}
    probs, odds = triple(f.get("probs")), triple(m.get("odds"), True)
    k = f.get("outcome")
    if m.get("mbs") != 1 or k not in MS or not probs or not odds or not 0 < probs[k] <= 1:
        return None
    if probs[k] < max(probs.values()) or f.get("p") != probs[k]:
        return None
    p, price = probs[k], odds[k]
    market = triple((m.get("market") or {}).get("implied"))
    sharp = m.get("sharp") or {}
    reference = triple(sharp.get("fair"))
    pick = m.get("pick") or {}
    ev = round(p * price - 1, 6)
    # Bu alt küme yalnız MS tahminiyle aynı yöndeki eski sinyalleri izler.
    # Modelden veya fiyat farkından yeni bir bahis tavsiyesi türetilmez.
    track = (pick.get("market") == k and pick.get("odds") == price and ev > 0 and
             reference is not None and sharp.get("source") in {"betfair", "avg"} and (sharp.get("edge") or {}).get(k, 0) > 0 and
             not any("veri hatası" in flag for flag in m.get("flags", [])))
    return {"id": m["id"], "key": list(identity(m)), "code": m.get("code"), "kickoff": m["kickoff"],
            "outcome": k, "probs": probs, "odds": odds, "market": market, "basis": f.get("basis"),
            "confidence": f.get("confidence"), "ev": ev, "break_even": round(1 / price, 6),
            "comparison": sharp.get("comparison"), "reference": reference, "reference_source": sharp.get("source") if reference else None,
            "decision": "track" if track else "pass", "reason": "fiyat" if ev <= 0 else
            ("sinyal" if track else "doğrulama eksik")}


def snapshot(m, now):
    ko = instant(m.get("kickoff"))
    if (not ko or now >= ko or m.get("status") != "scheduled" or m.get("result")
            or m.get("score_conflict") or m.get("identity_conflict") or not m.get("code")
            or any("güncellenemedi" in flag or "başladı/bitti" in flag for flag in m.get("flags", []))):
        return None
    row = projected(m)
    if not row or not all(row["key"]) or row["key"][2] == row["key"][3]:
        return None
    provenance = m.get("provenance") or {}
    keys = ["odds", "model", "fixture"]
    if row["reference"]:
        keys.append("sharp")
    evidence = {name: provenance.get(name) or {} for name in keys}
    for item in evidence.values():
        t = instant(item.get("t"))
        if not t or t > now or not item.get("source"):
            return None
    if row["reference"] and instant(m["sharp"].get("fetched_at")) != instant(evidence["sharp"]["t"]):
        return None
    if any(s not in {"nesine", "iddaa", "iddaa.com"} for s in evidence["odds"]["source"].split(", ")):
        return None
    return {**row, "version": VERSION, "at": now.isoformat(timespec="seconds"), "sources": evidence}


def capture(matches, book, now):
    """Mevcut diziyi asla değiştirme. Tek maçın ilk kaydı karneye, diğerleri revizyonlara."""
    rows = list(book["rows"])
    last = {tuple(r["key"]): r for r in rows}
    first = {tuple(r["key"]): r for r in reversed(rows)}
    fields = ("odds", "probs", "decision", "reference", "reference_source", "comparison", "version", "basis", "outcome")
    for m in matches:
        if m.get("mbs") != 1:
            continue
        key = identity(m)
        prev = last.get(key)
        if prev and (prev["code"] != m.get("code") or instant(prev["kickoff"]) != instant(m.get("kickoff"))):
            m["identity_conflict"] = True
            continue
        new = snapshot(m, now)
        if new and (not prev or (now > instant(prev["at"]) and any(new[k] != prev[k] for k in fields))):
            rows.append(new)
            first.setdefault(key, new)
            last[key] = new
        if key in first:
            r = first[key]
            m["ms_lock"] = {"at": r["at"], "version": r["version"], "outcome": r["outcome"],
                            "p": r["probs"][r["outcome"]], "odds": r["odds"][r["outcome"]],
                            "decision": r["decision"], "latest": last[key]["at"]}
    return {"schema": 1, "rows": rows}


def read_book(data, day):
    path = data / "singles" / f"{day}.json"
    if not path.exists():
        return {"schema": 1, "rows": []}
    book = json.loads(path.read_text(encoding="utf-8"))
    if book.get("schema") != 1 or not isinstance(book.get("rows"), list):
        raise ValueError(f"Geçersiz tek maç defteri {day}")
    return book


def collect(day, matches, book):
    """Bir gün için arşiv ve ilk kaydı ayrı tut. Aynı maç en fazla bir kez sayılır."""
    by_key = defaultdict(list)
    for m in matches:
        by_key[identity(m)].append(m)
    locked = {}
    for r in book["rows"]:
        if not instant(r["at"]) or not instant(r["kickoff"]) or not instant(r["at"]) < instant(r["kickoff"]):
            raise ValueError("Geçersiz maç öncesi kayıt")
        locked.setdefault(tuple(r["key"]), r)
    groups = {"archive": [], "locked": []}
    skipped = Counter()
    for key in by_key.keys() | locked.keys():
        pool = by_key.get(key, [])
        r = locked.get(key)
        if not r:
            pool = [m for m in pool if m.get("mbs") == 1 and m.get("forecast")]
            if not pool:
                continue
            if any(m.get("status") == "live" for m in pool):
                skipped["live"] += 1
                continue
            r = projected(pool[0])
            if not r:
                skipped["invalid"] += 1
                continue
        mode = "locked" if key in locked else "archive"
        m = pool[0] if pool else {}
        score = (m.get("result") or {}).get("ft")
        state = "missing"
        if (len(pool) > 1 or m.get("score_conflict") or m.get("identity_conflict") or
                (m and (instant(r["kickoff"]) != instant(m["kickoff"]) or r["code"] != m.get("code")))):
            state = "conflict"
        elif m.get("status") in VOID:
            state = "void"
        elif valid_ft(score) and m.get("status") == "finished":
            state = "settled"
        elif score is not None:
            state = "conflict"
        groups[mode].append(dict(r, day=str(day), state=state, score=score if state == "settled" else None))
    return groups, skipped


def resample(blocks, draws=5000):
    """Sabit tohumla gün blokları. Eksik skor yanlılığını gidermez."""
    if len(blocks) < 7:
        return None
    rng = random.Random(1901)
    values = []
    for _ in range(draws):
        sample = rng.choices(blocks, k=len(blocks))
        values.append(sum(x[0] for x in sample) / sum(x[1] for x in sample))
    values.sort()
    return [round(values[int(draws * q)], 5) for q in (.025, .975)]


def summary(rows):
    status = Counter(r["state"] for r in rows)
    net = hits = same = paired = 0
    day_blocks = defaultdict(lambda: [0.0, 0])
    scores = {"forecast": [0., 0.], "market": [0., 0.]}
    bins = defaultdict(list)
    for r in sorted(rows, key=lambda x: (x["day"], x["id"])):
        if r["state"] != "settled":
            continue
        k = r["outcome"]
        h, a = r["score"]
        winner = "1" if h > a else ("2" if a > h else "X")
        hits += k == winner
        change = r["odds"][k] - 1 if k == winner else -1
        net += change
        b = day_blocks[r["day"]]
        b[0] += change
        b[1] += 1
        p = r["probs"][k]
        bins[min(int(p * 10), 9)].append((p, int(k == winner), change))
        if r["market"]:
            paired += 1
            same += k == min(MS, key=r["odds"].get)
            for name, probabilities in (("forecast", r["probs"]), ("market", r["market"])):
                scores[name][0] += sum((probabilities[o] - int(o == winner)) ** 2 for o in MS)
                scores[name][1] -= math.log(max(1e-12, probabilities[winner]))
    n = status["settled"]
    miss = status["missing"]
    return {"n": len(rows), "settled": n, "missing": miss, "void": status["void"], "conflict": status["conflict"],
            "hits": hits, "net": round(net, 2), "roi": round(net / n, 6) if n else None,
            "days": len(day_blocks), "interval": resample(list(day_blocks.values())),
            "paired": paired, "same_favorite": same,
            "metrics": {k: [round(v / paired, 6) for v in values] for k, values in scores.items()} if paired else None,
            "bands": [{"low": k * 10, "n": len(b), "expected": round(sum(x[0] for x in b) / len(b), 5),
                       "hits": sum(x[1] for x in b), "roi": round(sum(x[2] for x in b) / len(b), 5)}
                      for k, b in sorted(bins.items())]}


def report(data: Path, as_of: date):
    days = [as_of - timedelta(days=i) for i in range(WINDOW, 0, -1)]
    groups = {"archive": [], "locked": []}
    skipped = Counter()
    files = 0
    for d in days:
        path = data / f"{d}.json"
        doc = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        files += int(bool(doc))
        found, excluded = collect(d, doc.get("matches", []), read_book(data, d))
        skipped.update(excluded)
        for name, rows in found.items():
            groups[name].extend(rows)
    return {"schema": 1, "from": str(days[0]), "to": str(days[-1]), "files": files,
            "excluded": dict(skipped), "archive": summary(groups["archive"]), "locked": summary(groups["locked"]),
            "tracked": summary([r for r in groups["locked"] if r["decision"] == "track"])}


def freeze_started(old, fresh):
    if identity(old) != identity(fresh) or instant(old["kickoff"]) != instant(fresh["kickoff"]):
        return {**old, "identity_conflict": True}
    pinned = dict(old)
    if old.get("code") and fresh.get("code") and old["code"] != fresh["code"]:
        pinned["identity_conflict"] = True
    if fresh.get("score_conflict") or fresh.get("identity_conflict"):
        pinned["score_conflict"] = True
    if fresh.get("result") and old.get("result") and old["result"].get("ft") != fresh["result"].get("ft"):
        pinned["score_conflict"] = True
    if fresh.get("status") in VOID:
        pinned["status"] = fresh["status"]
    elif not pinned.get("result") and not pinned.get("score_conflict"):
        if fresh.get("result"):
            pinned.update(result=fresh["result"], status="finished")
        elif fresh.get("status") == "live":
            pinned["status"] = "live"
    return pinned


def flag_duplicates(matches):
    by_id = defaultdict(list)
    by_match = defaultdict(list)
    for m in matches:
        by_id[m["id"]].append(m)
        by_match[identity(m)].append(m)
    for pool in (*by_id.values(), *by_match.values()):
        if len(pool) < 2:
            continue
        keys = {(identity(m), instant(m["kickoff"]), m.get("code"), m.get("mbs"), m["id"]) for m in pool}
        scores = {tuple(m["result"]["ft"]) for m in pool if (m.get("result") or {}).get("ft")}
        for m in pool:
            if len(keys) > 1:
                m["identity_conflict"] = True
            if len(scores) > 1:
                m["score_conflict"] = True
