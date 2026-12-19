"""Rebuild the bundled, result-only OpenFootball seasons from a local CC0 checkout."""

from pathlib import Path
from datetime import date
from collections import Counter
import gzip, json, sys
from .sources.open_feeds import game

RES = Path(__file__).parent / "resources"
LEAGUES = dict(
    zip(
        "en.1 en.2 en.3 en.4 de.1 de.2 de.3 tr.1 fr.1 fr.2 it.1 it.2 es.1 es.2 at.1 at.2 nl.1 pt.1 be.1 gr.1 sco.1 ch.1".split(),
        "ENG1 ENG2 ENG3 ENG4 GER1 GER2 GER3 TR1 FRA1 FRA2 ITA1 ITA2 ESP1 ESP2 AUT1 AUT2 NED1 POR1 BEL1 GRE1 SCO1 SUI1".split(),
        strict=True,
    )
)


def canonical(lg, team):
    return {
        "GER1": {
            "1-heidenheim-1846": "heidenheim",
            "1-union-berlin": "union-berlin",
            "st-pauli-1910": "st-pauli",
        },
        "AUT1": {"lask-linz": "lask", "salzburg": "rb-salzburg"},
    }.get(lg, {}).get(team, team)


def load():
    return json.loads(gzip.decompress((RES / "seasons.json.gz").read_bytes()))


def build(folder):
    scores = {}
    conflicts = set()
    events = {}
    count = Counter()
    for year in range(2010, 2026):
        for code, lg in LEAGUES.items():
            for suffix in ("", "-full"):
                f = folder / f"{year}-{(year + 1) % 100:02}" / (code + suffix + ".json")
                if not f.is_file() or (not suffix and f.with_name(code + "-full.json").exists()):
                    continue
                for m in json.loads(f.read_text(encoding="utf-8-sig"))["matches"]:
                    score = m.get("score") or {}
                    day = date.fromisoformat(m["date"])
                    g = game(
                        lg,
                        day,
                        m["team1"],
                        m["team2"],
                        score.get("ft") if isinstance(score, dict) else score,
                        "OpenFootball",
                    )
                    if not g or not date(year, 7, 1) <= day < date(year + 1, 7, 1):
                        count["skipped"] += 1
                        continue
                    k = (str(day), lg, canonical(lg, g.home), canonical(lg, g.away))
                    if k in scores and scores[k] != g.ft:
                        conflicts.add(k)
                    scores[k] = g.ft
                    if not suffix:
                        continue
                    xi = [[p["name"] for p in team["starter"]] for team in m.get("lineup", [])]
                    goals = [m.get("goals1", []), m.get("goals2", [])]
                    if (
                        len(xi) != 2
                        or any(len(set(side)) != 11 for side in xi)
                        or tuple(map(len, goals)) != g.ft
                    ):
                        continue
                    ref = (m.get("referees") or [{}])[0].get("name")
                    bookings = m.get("bookings")
                    cards = sum(map(len, bookings)) if bookings is not None else None
                    pen = sum(bool(p.get("penalty")) for side in goals for p in side)
                    scorers = [[p["name"] for p in side if not p.get("owngoal")] for side in goals]
                    events[k] = [*k, ref, cards, pen, xi, scorers]
    counts = Counter((d, l, t) for d, l, h, a in scores for t in (h, a))
    conflicts.update(
        (d, l, h, a) for d, l, h, a in scores if h == a or max(counts[d, l, h], counts[d, l, a]) > 1
    )
    for k in conflicts:
        scores.pop(k)
        events.pop(k, None)
    rows = sorted([*k, *v] for k, v in scores.items())
    result = dict(
        source="https://github.com/openfootball/football.json",
        license="CC0-1.0",
        conflicts=len(conflicts),
        rows=rows,
        events=sorted(events.values()),
    )
    (RES / "seasons.json.gz").write_bytes(
        gzip.compress(json.dumps(result, separators=(",", ":"), ensure_ascii=False).encode(), mtime=0)
    )
    print(len(rows), len(events), count, len(conflicts), Counter(r[1] for r in rows))


if __name__ == "__main__":
    build(Path(sys.argv[1]))
