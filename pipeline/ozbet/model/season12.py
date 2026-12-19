"""Forward-only feature store and month-by-month evaluation. No market data is used for training."""

from collections import defaultdict, deque
from itertools import groupby
from math import exp
import numpy as np
from scipy.stats import skellam
from scipy.special import softmax
from scipy.optimize import minimize
from datetime import date


class Club:
    def __init__(self):
        self.games = deque(maxlen=24)
        self.rating = 1500.0

    def form(self, day, venue, mean):
        v = [x for x in self.games if 0 < day - x[0] <= 430]
        e = [x for x in v if x[1] == venue]

        def goals(g, i, k):
            return (k * mean + sum(m[i] for m in g)) / (len(g) + k)

        return [
            goals(v, 2, 8),
            goals(v, 3, 8),
            goals(e, 2, 10),
            goals(e, 3, 10),
            sum(m[4] for m in v[-6:]) / (len(v[-6:]) + 3),
            sum(m[5] for m in v[-6:]) / (len(v[-6:]) + 3),
            (sum(m[2] == m[3] for m in v) + 2) / (len(v) + 8),
            min(21, day - v[-1][0]) if v else 21,
            len(v),
            (self.rating - 1500) * exp(-max(0, day - v[-1][0] - 60) / 365) if v else 0,
        ]


class State:
    def __init__(self):
        self.teams = defaultdict(Club)
        self.lgs = defaultdict(lambda: deque(maxlen=650))
        self.totals = defaultdict(lambda: np.zeros(5))

    def features(self, d, l, h, a):
        t = date.fromisoformat(d).toordinal()
        n = len(self.lgs[l])
        hgo, ago, win, draw, loss = self.totals[l]
        v = [(a + b) / (n + 80) for a, b in zip((hgo, ago, win, draw, loss), (120, 94, 36, 21, 23))]
        x, y = v[:2]
        mean = (x + y) / 2
        A = self.teams[l, h].form(t, 0, mean)
        B = self.teams[l, a].form(t, 1, mean)
        diff = (A[-1] - B[-1] + 55) / 400
        expected = 1 / (1 + 10**-diff)
        return [
            *v,
            *A,
            *B,
            expected,
            abs(diff),
            A[4] - B[4],
            A[5] - B[5],
            (A[0] * B[1] - B[0] * A[1]) / mean**2,
        ]

    def update(self, row, features):
        d, l, h, a, i, j = row
        pool = self.lgs[l]
        if len(pool) == pool.maxlen:
            self.totals[l] -= pool[0]
        v = np.array([i, j, i > j, i == j, i < j], dtype=float)
        self.totals[l] += v
        pool.append(v)
        err = (i > j) + 0.5 * (i == j) - features[25]
        for side, name, gf, ga, e in ((0, h, i, j, err), (1, a, j, i, -err)):
            c = self.teams[l, name]
            c.rating = 1500 + features[14 + 10 * side] + 22 * e
            c.games.append(
                (
                    date.fromisoformat(d).toordinal(),
                    side,
                    gf,
                    ga,
                    e,
                    (gf - ga) - 2 * (features[25] - 0.5) * (1 - 2 * side),
                )
            )


def matrix(rows, state):
    out = []
    for _, it in groupby(rows, key=lambda r: r[0]):
        batch = list(it)
        xs = [state.features(*r[:4]) for r in batch]
        for r, x in zip(batch, xs):
            state.update(r, x)
        out.extend(xs)
    return np.asarray(out)


def poisson(x, y):
    q = skellam.cdf(0, x, y)
    d = skellam.pmf(0, x, y)
    return np.column_stack((1 - q, d, q - d))


def core(F):
    x, y, w, d, l = F[:, :5].T
    mu = (x + y) / 2

    def rates(i, j):
        return np.clip(x * F[:, i] * F[:, j + 10] / mu**2, 0.22, 4.6), np.clip(
            y * F[:, i + 10] * F[:, j] / mu**2, 0.22, 4.6
        )

    a, b = rates(5, 6)
    u, v = rates(7, 8)
    s = np.clip(0.50 * F[:, 27] + 0.10 * F[:, 28], -0.35, 0.35)
    P = poisson(a, b)
    corr = 0.075 * a * b * np.exp(-a - b)
    z = 10 ** ((F[:, 14] - F[:, 24] + 55) / 400)
    draw = np.sqrt(z) * 2 * d / (1 - d)
    e = np.column_stack((z, draw, np.ones_like(z)))
    # Gamma-Poisson prior means, common component, plus a separate empirical draw shrinkage model.
    D = (2 * P[:, 1] + F[:, 11] + F[:, 21] + d) / 5
    k = (1 - D) / (1 - P[:, 1])
    return {
        "Lig": F[:, 2:5],
        "Elo": e / e.sum(1, keepdims=True),
        "Bayes": P,
        "Ev / deplasman": poisson(u, v),
        "İki değişkenli": poisson(a - 0.12, b - 0.12),
        "Dixon-Coles": P + np.column_stack((-corr, 2 * corr, -corr)),
        "Rakip gücü": poisson(a * np.exp(s), b * np.exp(-s)),
        "Beraberlik": np.column_stack((k * P[:, 0], D, k * P[:, 2])),
    }


def models(x, y, target):
    out = core(target)
    errors = {}
    # A regularised multinomial model standardised only on its fitting period.
    mu = x.mean(0)
    sd = np.maximum(x.std(0), 0.001)

    def scale(a):
        return np.column_stack(((a - mu) / sd, np.ones(len(a))))

    A = scale(x)
    Y = np.eye(3)[y]

    def objective(v):
        W = v.reshape(A.shape[1], 3)
        P = softmax(A @ W, axis=1)
        return -np.log(P[np.arange(len(x)), y].clip(1e-10)).sum() + 5 * v @ v, (
            A.T @ (P - Y)
        ).ravel() + 10 * v

    opt = minimize(
        objective, np.zeros(A.shape[1] * 3), jac=True, method="L-BFGS-B", options={"maxiter": 180}
    )
    if opt.success:
        out["Lojistik"] = softmax(scale(target) @ opt.x.reshape(-1, 3), axis=1)
    else:
        errors["Lojistik"] = str(opt.message)
    for name in ("XGBoost", "CatBoost"):
        try:
            if name == "XGBoost":
                from xgboost import XGBClassifier

                model = XGBClassifier(
                    n_estimators=85,
                    max_depth=4,
                    learning_rate=0.055,
                    n_jobs=2,
                    random_state=12,
                    tree_method="hist",
                    min_child_weight=30,
                )
            else:
                from catboost import CatBoostClassifier

                model = CatBoostClassifier(
                    iterations=90,
                    depth=5,
                    learning_rate=0.075,
                    random_seed=12,
                    thread_count=2,
                    verbose=False,
                    allow_writing_files=False,
                )
            model.fit(x, y)
            out[name] = model.predict_proba(target).astype(float)
        except (ImportError, OSError, ValueError, RuntimeError) as err:
            errors[name] = type(err).__name__
    return out, errors


def score(p, y):
    return ((p - np.eye(3)[y]) ** 2).sum(1)


def metrics(p, y):
    return dict(
        n=len(y),
        hit=int((p.argmax(1) == y).sum()),
        brier=round(float(score(p, y).mean()), 6),
        loss=round(float(-np.log(p[np.arange(len(y)), y].clip(1e-9)).mean()), 6),
        draw=round(float(p[:, 1].mean()), 5),
        actual=round(float((y == 1).mean()), 5),
        drawTop=int((p.argmax(1) == 1).sum()),
    )


def weights(loss):
    return softmax(-110 * (loss - loss.min()))


def sequential(stack, y, months):
    # Every row in a calendar month uses identical weights. Updating happens afterwards.
    out = np.empty((len(y), 3))
    hist = np.zeros(len(stack))
    size = 0
    for m, ii in groupby(range(len(y)), key=months.__getitem__):
        idx = list(ii)
        out[idx] = np.einsum("m,mij->ij", weights(hist / max(1, size)), stack[:, idx])
        hist = 0.94 * hist + np.array([score(p[idx], y[idx]).sum() for p in stack])
        size = 0.94 * size + len(idx)
    return out, weights(hist / max(1, size))


def bucket(p, truth):
    return [
        dict(
            lo=i / 10,
            n=int(g.sum()),
            mean=round(float(p[g].mean()), 4),
            actual=round(float(truth[g].mean()), 4),
        )
        for i in range(10)
        if (g := (np.minimum(9, (p * 10).astype(int)) == i)).any()
    ]


def evaluate(rows, extra, fixtures, history_by_day=None):
    state = State()
    X = matrix(rows, state)
    matrix(extra, state)
    split = sum(r[0] < "2023-07-01" for r in rows)
    warm = sum("2023-07-01" <= r[0] < "2024-07-01" for r in rows)
    Y = np.array([int(r[4] <= r[5]) + int(r[4] < r[5]) for r in rows])
    if history_by_day is not None:
        from copy import deepcopy

        live = []
        for d, group in groupby(fixtures, key=lambda f: f[0]):
            current = deepcopy(state)
            matrix(history_by_day[d], current)
            live.extend(current.features(*f) for f in group)
        live = np.asarray(live)
    else:
        live = np.asarray([state.features(*f) for f in fixtures]).reshape((-1, X.shape[1]))
    test = np.vstack([X[split:], live])
    base, errors = models(X[:split], Y[:split], test)
    y = Y[split:]
    n = len(y)
    periods = [r[0][:7] for r in rows[split:]]
    S = np.stack(list(base.values()))
    combo, W = sequential(S[:, :n], y, periods)
    report = dict(
        train=split,
        warm=warm,
        archive=len(rows),
        extra=len(extra),
        errors=errors,
        weights=dict(zip(base, W.round(6).tolist())),
    )
    base["Birleşik"] = np.vstack([combo, np.einsum("m,mij->ij", W, S[:, n:])])
    yt = y[warm:]
    q = combo[warm:]
    meta = rows[split + warm :]
    report["results"] = {k: metrics(p[warm:n], yt) for k, p in base.items()}
    report["groups"] = {}
    for field, labels in [
        ("league", np.array([r[1] for r in meta])),
        ("season", np.array(["2024/25" if r[0] < "2025-07-01" else "2025/26" for r in meta])),
    ]:
        report["groups"][field] = {
            str(v): metrics(q[labels == v], yt[labels == v]) for v in sorted(set(labels))
        }
    fav = q.argmax(1)
    report["drawBins"] = bucket(q[:, 1], yt == 1)
    report["failureBins"] = bucket(1 - q.max(1), yt != fav)
    report["misses"] = {
        a + " → " + b: int(((fav == i) & (yt == j)).sum())
        for i, a in enumerate("1X2")
        for j, b in enumerate("1X2")
        if i != j
    }
    days = defaultdict(list)
    for r, v in zip(meta, score(q, yt) - score(base["Lig"][warm:n], yt)):
        days[r[0]].append(v)
    z = np.array([(sum(v), len(v)) for v in days.values()])
    samples = z[np.random.default_rng(12).integers(len(z), size=(2000, len(z)))].sum(1)
    report["delta"] = np.quantile(samples[:, 0] / samples[:, 1], [0.025, 0.975]).round(5).tolist()
    return (
        report,
        [{k: p[n + i].round(6).tolist() for k, p in base.items()} for i in range(len(live))],
        live,
    )
