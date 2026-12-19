"""Sabit harmanı temel alan, zaman sıralı ve düzenlileştirilmiş karşılaştırma."""

from __future__ import annotations
from collections import defaultdict
import math
import numpy as np
from scipy.optimize import minimize
from scipy.special import softmax, logsumexp
from ..agents.singles import MS, resample

GROUPS = ("rest", "travel", "squad", "move", "ref", "calibration")
MIN_TRAIN = 80
MIN_FACTOR = 25
MIN_LEAGUE = 40
L2 = 12.0


def features(r, group):
    p = np.array([r["blend"][k] for k in MS])
    if group == "calibration":
        logs = np.log(np.clip(p, 1e-8, 1))
        return logs - logs.mean()
    return r["features"].get(group)


def fit(rows, group):
    """Tüm liglere ortak katsayı. Kalibrasyonda lig başına ayrı, sıfıra çekilen düzeltme."""
    selected = [r for r in rows if features(r, group) is not None]
    if len(selected) < MIN_FACTOR:
        return None
    base = np.log(np.clip([[r["blend"][k] for k in MS] for r in selected], 1e-8, 1))
    x = np.array([features(r, group) for r in selected])
    y = np.array([MS.index(r["actual"]) for r in selected])
    leagues = sorted({r["league"] for r in selected}) if group == "calibration" else []
    columns = [np.ones(len(selected))]
    included = []
    for lg in leagues:
        mask = np.array([r["league"] == lg for r in selected])
        if mask.sum() >= MIN_LEAGUE:
            included.append(lg)
            columns.append(mask.astype(float))
    design = np.array(columns).T

    def objective(b):
        z = base + x * (design @ b)[:, None]
        loss = np.sum(logsumexp(z, axis=1) - z[np.arange(len(y)), y]) + L2 * (b @ b) / 2
        grad = softmax(z, axis=1)
        grad[np.arange(len(y)), y] -= 1
        return loss, design.T @ np.sum(grad * x, axis=1) + L2 * b

    result = minimize(objective, np.zeros(len(columns)), jac=True, bounds=[(-0.45, 0.45)] * len(columns))
    if not result.success or not np.isfinite(result.x).all():
        return None
    return dict(
        n=len(selected),
        coef=round(float(result.x[0]), 7),
        leagues={k: round(float(b), 7) for k, b in zip(included, result.x[1:])},
    )


def train(rows, asof):
    past = [r for r in rows if r["day"] < asof and r.get("available") and r["available"] < asof]
    if len(past) < MIN_TRAIN or len({r["day"] for r in past}) < 5:
        return {}
    return {g: fit(past, g) for g in GROUPS}


def adjust(row, models, groups=GROUPS):
    base = np.log(np.clip([row["blend"][k] for k in MS], 1e-8, 1))
    effect = np.zeros(3)
    used = []
    for group in groups:
        model = models.get(group)
        if not model:
            continue
        v = features(row, group)
        if v is None:
            continue
        coef = model["coef"] + model["leagues"].get(row["league"], 0)
        effect += coef * np.array(v)
        used.append(group)
    if not used:
        return None
    effect -= effect.mean()
    p = softmax(base + np.clip(effect, -0.25, 0.25))
    return dict(p=dict(zip(MS, np.round(p, 7).tolist())), used=used)


def measure(rows):
    if not rows:
        return {"n": 0}
    byday = defaultdict(lambda: [0.0, 0])
    sums = np.zeros((2, 3))
    for row, p in rows:
        diff = []
        for j, probs in enumerate((row["blend"], p)):
            loss = sum((probs[k] - int(row["actual"] == k)) ** 2 for k in MS)
            diff.append(loss)
            sums[j] += np.array(
                [max(MS, key=probs.get) == row["actual"], loss, -math.log(max(1e-9, probs[row["actual"]]))]
            )
        byday[row["day"]][0] += diff[1] - diff[0]
        byday[row["day"]][1] += 1
    result = {"n": len(rows), "days": len(byday), "interval": resample(list(byday.values()), 5000)}
    for name, (hit, brier, ll) in zip(("base", "test"), sums):
        result[name] = dict(
            hits=int(hit), brier=round(brier / len(rows), 6), logloss=round(ll / len(rows), 6)
        )
    return result


def validate(rows):
    tests = {k: [] for k in (*GROUPS, "all")}
    for day in sorted(set(r["day"] for r in rows)):
        models = train(rows, day)
        if not models:
            continue
        for r in rows:
            if r["day"] != day:
                continue
            for k in tests:
                trial = adjust(r, models, GROUPS if k == "all" else (k,))
                if trial:
                    tests[k].append((r, trial["p"]))
    out = {k: measure(v) for k, v in tests.items()}
    out["by_league"] = {
        lg: measure([(r, p) for r, p in tests["all"] if r["league"] == lg])
        for lg in sorted({r["league"] for r, _ in tests["all"]})
    }
    return out
