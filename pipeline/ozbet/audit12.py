"""One-time, retrospective MBS 1 comparison. No post-match external files in replay."""

import csv
from datetime import date
from itertools import groupby
from pathlib import Path
import argparse
import numpy as np
from .pro import recent
from . import config, lab
from .archive12 import RES, canonical, load
from .sources.open_feeds import key
from .agents.singles import instant, triple
from .model.season12 import evaluate, metrics, score
from .run import _write


def run(data, out):
    with (RES / "rev05.csv").open(encoding="utf-8-sig") as f:
        rows = sorted(csv.DictReader(f, delimiter=";"), key=lambda v: v["Gün"])
    all_games = lab.local_games(data, date(2026, 12, 19))
    fixtures = []
    prices = []
    history = {}
    kept = []
    excluded = []
    for day, group in groupby(rows, key=lambda v: v["Gün"]):
        d = date.fromisoformat(day)
        history[day] = recent(all_games, d)[0]
        ms = {m["id"]: m for m in lab.matches(data, d)}
        for r in group:
            m = ms[r["Maç kimliği"]]
            lg = r["Lig"]
            if not m.get("code"):
                excluded.append(m["id"])
                continue
            kept.append(r)
            assert lg == m["league"] and lab.outcome(m) == r["Sonuç"] and m["status"] == "finished"
            assert instant(m["provenance"]["odds"]["t"]) < instant(m["kickoff"]) and triple(
                m["odds"], odds=True
            )
            fixtures.append((day, lg, *(canonical(lg, key(m[side]["name"])) for side in ("home", "away"))))
            prices.append([m["odds"][k] for k in "1X2"])
    rows = kept
    assert len(set(fixtures)) == len(fixtures)
    report, pred, _ = evaluate(load()["rows"], [], fixtures, history)
    if report["errors"]:
        raise RuntimeError(report["errors"])
    y = np.array(["1X2".index(r["Sonuç"]) for r in rows])
    prices = np.array(prices)
    models = {
        n: np.array([[float(r[n + " " + k].replace(",", ".")) for k in "1X2"] for r in rows])
        for n in ("Piyasa", "REV05")
    }
    models["REV12"] = np.array([r["Birleşik"] for r in pred])
    stats = {}
    nets = {}
    for name, p in models.items():
        picks = p.argmax(1)
        nets[name] = (picks == y) * prices[np.arange(len(y)), picks] - 1
        stats[name] = metrics(p, y) | dict(net=round(float(nets[name].sum()), 3))
    dif = score(models["REV12"], y) - score(models["Piyasa"], y)
    totals = np.array(
        [
            (sum(dif[ids]), len(ids))
            for ids in ([i for i, r in enumerate(rows) if r["Gün"] == day] for day in history)
        ]
    )
    samples = totals[np.random.default_rng(1212).integers(len(totals), size=(5000, len(totals)))].sum(1)
    result = dict(
        excluded=excluded,
        metrics=stats,
        interval=np.quantile(samples[:, 0] / samples[:, 1], [0.025, 0.975]).round(5).tolist(),
        days=len(history),
    )
    _write(RES / "replay.json", result)
    print(result)
    with out.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(
            ["Gün", "Lig", "Ev", "Konuk", "Sonuç", "Oran 1", "Oran X", "Oran 2"]
            + [n + " " + k for n in models for k in ["1", "X", "2", "seçim", "sanal net"]]
            + ["Kimlik"]
        )
        for i, r in enumerate(rows):
            v = [r[k] for k in ("Gün", "Lig", "Ev sahibi", "Deplasman", "Sonuç")] + list(prices[i])
            for n, p in models.items():
                v.extend([*p[i], "1X2"[p[i].argmax()], round(nets[n][i], 3)])
            w.writerow(
                [str(x).replace(".", ",") if not isinstance(x, str) else x for x in v] + [r["Maç kimliği"]]
            )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("out", type=Path)
    run(config.DATA_DIR, p.parse_args().out)
