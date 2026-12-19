"""Araştırma modeli. Fiyatı kullanmaz. Ana seçimleri değiştirmez."""

from __future__ import annotations
from collections import defaultdict, Counter
from datetime import timedelta
import math
import numpy as np
from scipy.stats import skellam
from .dixon_coles import tau, clamp_rho
from .simulate import seed_for

VERSION = "gamma-dc-1"
DRAWS = 500
REPEATS = 40
KEYS = ("1", "X", "2")
PRIOR = 10.0
HALF_LIFE = 100
XG_WEIGHT = 0.35


def history(games, asof):
    """Çelişkileri ayır, aynı karşılaşmayı farklı kaynaklardan tekrar sayma."""
    index = defaultdict(list)
    for g in games:
        age = (asof - g.day).days
        if g.reported and g.reported >= asof:
            continue
        if 0 < age <= 540 and (g.xg is None or age >= 31):
            index[g.identity].append(g)
    rows = []
    for candidates in index.values():
        if len({r.ft for r in candidates}) > 1 or len({r.xg for r in candidates if r.xg}) > 1:
            continue
        rows.append(max(candidates, key=lambda g: bool(g.xg)))
    # Tarih kayması veya aynı gün iki farklı rakip olduğunda belirsiz olayları çıkar.
    played = Counter((g.day, t) for g in rows for t in (g.home, g.away))
    return sorted(
        [
            g
            for g in rows
            if played[g.day, g.home] == played[g.day, g.away] == 1
            and all((g.lg, g.day + timedelta(days=i), g.home, g.away) not in index for i in (-1, 1))
        ],
        key=lambda g: g.identity,
    )


class League:
    def __init__(self, games, asof):
        rows = history(games, asof)
        self.elo = defaultdict(lambda: 1500.0)
        self.recent = defaultdict(list)
        self.asof = asof
        self.n = len(rows)
        total = np.zeros(2)
        mass = 0.0
        for g in rows:
            h, a = g.home, g.away
            # Önce o tarihte bilinen rakip gücünü kullan. Sonra iki takımı güncelle.
            eh, ea = self.elo[h], self.elo[a]
            prob = 1 / (1 + 10 ** ((ea - eh - 60) / 400))
            target = 1 if g.ft[0] > g.ft[1] else 0 if g.ft[0] < g.ft[1] else 0.5
            self.elo[h] += 20 * (target - prob)
            self.elo[a] -= 20 * (target - prob)
            w = 2 ** (-(asof - g.day).days / HALF_LIFE)
            y = np.array(g.ft, dtype=float)
            if g.xg:
                y = (1 - XG_WEIGHT) * y + XG_WEIGHT * np.array(g.xg)
            total += w * y
            mass += w
            self.recent[h].append((g, w, y, ea, 0))
            self.recent[a].append((g, w, y[::-1], eh, 1))
        self.base = (total + 10 * np.array([1.45, 1.15])) / (mass + 10)

    def team(self, t):
        rows = self.recent.get(t, [])[-30:]
        if len(rows) < 5 or (self.asof - rows[-1][0].day).days > 90:
            return None
        shape = np.full(2, PRIOR)
        rate = np.full(2, PRIOR)
        xgs = []
        sources = set()
        for g, w, y, opp, side in rows:
            adj = math.exp(max(-0.35, min(0.35, (opp - 1500) / 800)))
            expected = self.base[::-1] if side else self.base
            shape += w * y
            rate += w * expected * np.array([1 / adj, adj])
            if g.xg:
                xgs.append(g.xg[side])
            sources.add(g.src)
        return (
            shape,
            rate,
            dict(
                n=len(rows),
                elo=round(self.elo[t]),
                last=str(rows[-1][0].day),
                xg_n=len(xgs),
                xg=round(float(np.mean(xgs)), 2) if xgs else None,
                sources=sorted(sources),
            ),
        )

    def predict(self, home, away, mid):
        if self.n < 40 or home == away:
            return
        h, a = self.team(home), self.team(away)
        if not h or not a:
            return
        rng = np.random.default_rng(seed_for(VERSION + mid))
        ha, hd = rng.gamma(h[0], 1 / h[1], size=(DRAWS, 2)).T
        aa, ad = rng.gamma(a[0], 1 / a[1], size=(DRAWS, 2)).T
        lh = np.clip(self.base[0] * ha * ad, 0.10, 5.0)
        la = np.clip(self.base[1] * aa * hd, 0.10, 5.0)
        result = simulate(lh, la, rng)
        result.update(home=h[2], away=a[2], league_n=self.n)
        return result


def exact(lh, la, rho):
    # Düşük dört hücredeki Dixon-Coles farklarını tam Skellam dağılımına ekle.
    d = np.exp(-lh - la) * lh * la * rho
    return np.stack(
        [skellam.sf(0, lh, la) + d, skellam.pmf(0, lh, la) - 2 * d, skellam.cdf(-1, lh, la) + d], axis=-1
    )


def simulate(lh, la, rng):
    rho = clamp_rho(-0.06, lh, la)
    p = exact(lh, la, rho)
    limits = np.quantile(p, [0.05, 0.95], axis=0)
    h, a = np.repeat(lh, REPEATS), np.repeat(la, REPEATS)
    x, y = rng.poisson(h), rng.poisson(a)
    w = tau(x, y, h, a, rho)
    w /= w.sum()
    freq = np.array([w[x > y].sum(), w[x == y].sum(), w[x < y].sum()])
    scores = Counter()
    pairs, mass = np.unique(x * 100 + y, return_inverse=True)
    for v, s in zip(pairs, np.bincount(mass, weights=w)):
        scores[f"{v // 100}-{v % 100}"] = round(float(s), 5)

    def vector(v):
        return dict(zip(KEYS, np.round(v, 6).tolist()))

    return dict(
        probs=vector(p.mean(axis=0)),
        low=vector(limits[0]),
        high=vector(limits[1]),
        mc=vector(freq),
        draws=len(x),
        gap=round(float(abs(freq - p.mean(axis=0)).max()), 6),
        goals=[round(float(u.mean()), 3) for u in (lh, la)],
        over=round(float(w[x + y >= 3].sum()), 5),
        btts=round(float(w[(x > 0) & (y > 0)].sum()), 5),
        scores=scores.most_common(3),
        scenarios=[vector(exact(lh * f, la * g, rho).mean(axis=0)) for f, g in ((0.85, 1), (1, 0.85))],
    )
