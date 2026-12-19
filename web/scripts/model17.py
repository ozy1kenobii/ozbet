"""Run from web after node scripts/input17.mjs rows.json; pass output directory."""

import numpy as np, json, sys, xlsxwriter
from pathlib import Path
from scipy.stats import poisson, nbinom
from scipy.special import logit, expit
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import (
    RandomForestClassifier,
    ExtraTreesClassifier,
    GradientBoostingClassifier,
)
from datetime import datetime, timedelta, timezone

out = Path(sys.argv[1])
A = json.load(open("inputs17.json"))
N = len(A)
D = np.array([x["day"] for x in A])
L = np.array([x["pre"]["league"] for x in A])
assert len(set(x["pre"]["id"] for x in A)) == N
assert all(
    x["at"] < 1000 * datetime.fromisoformat(x["pre"]["kickoff"]).timestamp() for x in A
)
K = "1 X 2 U2.5 O2.5 BTTS_Y BTTS_N U1.5 O1.5 U3.5 O3.5".split()
G = [slice(0, 3), slice(3, 5), slice(5, 7), slice(7, 9), slice(9, 11)]
od = np.ones((N, 11))
mask = np.zeros_like(od, bool)
B = mask.astype(float)
F = B.copy()
Y = B.copy()
T = B.copy()
for i, a in enumerate(A):
    for x in a["picks"]:
        j = K.index(x["market"])
        mask[i, j] = True
        od[i, j], B[i, j], F[i, j], Y[i, j], T[i, j] = [
            x[k] for k in ("price", "p", "fair", "y", "model")
        ]
S = [x["pre"].get("stats") or {} for x in A]


def stat(h, k):
    return np.array([((s.get(h) or {}).get(k)) for s in S], float)


def col(k):
    return np.array([a["pre"]["model"][k] for a in A])


H, V = col("lambda_home"), col("lambda_away")
good = col("data_quality") == "high"


def pdf(h, v, r=0, kind=""):
    z = np.arange(22)

    def mass(x):
        m = x[:, None]
        return nbinom.pmf(z, r, r / (r + m)) if kind == "nb" else poisson.pmf(z, m)

    p = mass(h)[:, :, None] * mass(v)[:, None, :]
    if kind == "dc":
        p[:, 0, 0] *= 1 - r * h * v
        p[:, 1, 1] *= 1 - r
        p[:, 0, 1] *= 1 + r * h
        p[:, 1, 0] *= 1 + r * v
    if kind == "common":
        p = sum(
            poisson.pmf(j, r) * np.pad(p, ((0,0),(j,0),(j,0)))[:, :22, :22]
            for j in range(6)
        )
    p = p.clip(0)
    p /= p.sum((1, 2))[:, None, None]
    x, y = np.indices((22, 22))
    arr = np.stack(
        [
            p[:, b].sum(1)
            for b in [
                x > y,
                x == y,
                x < y,
                x + y < 3,
                x + y >= 3,
                (x * y > 0),
                (x * y == 0),
                x + y < 2,
                x + y >= 2,
                x + y < 4,
                x + y >= 4,
            ]
        ],
        1,
    )
    assert all(np.allclose(arr[:, g].sum(1), 1) for g in G)
    return arr


models = {}


def add(n, p):
    assert n not in models and p.shape == B.shape and np.isfinite(p).all()
    models[n] = p.clip(0.00001, 0.99999)


add("REV16", B)
add("Marjsız piyasa", F)
add("Takım modeli", T)
P = pdf(H, V)
add("Poisson", P)
for r in [-0.1, -0.05, 0.05]:
    add("Dixon-Coles ρ " + str(r), pdf(H, V, r, "dc"))
for r in [2, 5, 12]:
    add("Negatif binom k " + str(r), pdf(H, V, r, "nb"))
for r in [0.05, 0.15, 0.25]:
    add("Ortak gol λ " + str(r), pdf(H - r, V - r, r, "common"))
for n, h, v in [
    ("Saha nötrleştirme", H / 1.1, V * 1.1),
    ("Sabit toplam 2,6", H * 2.6 / (H + V), V * 2.6 / (H + V)),
    ("Güç sıkıştırma", 0.75 * H + 0.25 * V, 0.75 * V + 0.25 * H),
    ("Düşük tempo", 0.9 * H, 0.9 * V),
    ("Yüksek tempo", 1.1 * H, 1.1 * V),
]:
    add(n, pdf(h, v))
for k in ["form", "venue_form"]:
    for decay in [0, 0.25, 0.5, 0.8, 1]:

        def form(t):
            def single(s):
                vals = (s.get(t) or {}).get(k) or []
                return (
                    np.average(
                        [{"W": 1, "L": -1}.get(x, 0) for x in vals],
                        weights=decay ** np.arange(len(vals)),
                    )
                    if vals
                    else 0
                )

            return np.array([single(s) for s in S])

        m = np.exp(0.22 * (form("home") - form("away")))
        add(k + " zaman çarpanı " + str(decay), pdf(H * m, V / m))
for k in ["", "venue_"]:
    gf, ga, of, oa = [
        stat(t, k + q + "_avg") for t in ["home", "away"] for q in ["gf", "ga"]
    ]
    for n, h, v in [
        ("Hücum", gf, of),
        ("Savunma", oa, ga),
        ("Aritmetik", (gf + oa) / 2, (of + ga) / 2),
        ("Geometrik", np.sqrt(gf * oa), np.sqrt(of * ga)),
        ("Çarpım", gf * oa / 1.3, of * ga / 1.3),
    ]:
        add(
            ("Saha " if k else "Genel ") + n,
            pdf(
                np.where(np.isnan(h), H, (H + h) / 2),
                np.where(np.isnan(v), V, (V + v) / 2),
            ),
        )
for n, p in [
    ("Piyasa %75", 0.75 * F + 0.25 * T),
    ("Takım %75", 0.25 * F + 0.75 * T),
    ("Poisson ve piyasa", (P + F) / 2),
    ("Poisson ve takım", (P + T) / 2),
    ("Üçlü eşit", (P + T + F) / 3),
    ("Üçlü medyan", np.median([P, T, F], 0)),
    ("Alt sınır", np.minimum(T, F)),
    ("Üst sınır", np.maximum(T, F)),
    ("Geometrik skor", np.sqrt(T * F)),
    ("Harmonik skor", 2 * T * F / (T + F + 1e-9)),
]:
    add(n, p)
for n, cond in [
    ("Kalite yüksek", good),
    ("İstatistik var", np.array([bool(s) for s in S])),
    ("Örneklem 8+", stat("home", "n") >= 8),
    ("İki saha 5+", np.minimum(stat("home", "venue_n"), stat("away", "venue_n")) >= 5),
    (
        "Oran geçmişi var",
        np.array([len(x["pre"].get("odds_history") or []) >= 2 for x in A]),
    ),
]:
    add(n + " ise baz, aksi piyasa", np.where(cond[:, None], B, F))
folds = ["2026-11-21", "2026-11-28", "2026-12-05", "2026-12-08", "2026-12-19"]


def fit(n, p, idx):
    if n not in models:
        models[n] = B.copy()
    models[n][idx] = p[idx].clip(0.00001, 0.99999)


for start, end in zip(folds, folds[1:]):
    tr = D < start
    te = (D >= start) & (D < end)
    assert max(D[tr]) < min(D[te])
    for days in [7, 14, 28, 100]:
        for local in [True, False]:
            p = B.copy()
            for l in np.unique(L[te]):
                m = tr & (
                    D.astype("datetime64[D]")
                    >= np.datetime64(start) - np.timedelta64(days, "D")
                )
                if local:
                    m &= L == l
                p[L == l] += ((Y - B) * mask)[m].sum(0) / (12 + mask[m].sum(0))
            fit(("Lig " if local else "Genel ") + "artık gün " + str(days), p, te)
    for strength in [3, 30, 100, 300]:
        p = B.copy()
        for l in np.unique(L[te]):
            m = tr & (L == l)
            p[L == l] += ((Y - F) * mask)[m].sum(0) / (strength + mask[m].sum(0))
        fit("Lig piyasa öncül " + str(strength), p, te)
    for src, arr in [("Baz", B), ("Piyasa", F), ("Takım", T), ("Poisson", P)]:
        for fn, pts in [
            ("Kimlik", [arr]),
            ("Logit", [logit(arr.clip(0.0001, 0.9999))]),
            ("Karesel", [arr, arr**2]),
        ]:
            X = np.stack(pts, 2)
            lr = LogisticRegression(C=10).fit(
                X[mask & tr[:, None]], Y[mask & tr[:, None]]
            )
            fit(
                "Kalibrasyon " + src + " " + fn,
                lr.predict_proba(X.reshape(N * 11, -1))[:, 1].reshape(N, 11),
                te,
            )
    for name, inputs in [
        ("Temel", [B]),
        ("Fark", [T, F, T - F]),
        ("Gol", [P, T, F]),
        (
            "Pazar",
            [T, F, P]
            + [np.broadcast_to(np.arange(11) == i, B.shape) for i in range(11)],
        ),
        ("Kalite", [B, P, good[:, None] + np.zeros_like(B), np.abs(T - F)]),
    ]:
        X = np.stack(inputs, 2)
        for cls, method in [
            ("LR", LogisticRegression(C=10)),
            (
                "RF",
                RandomForestClassifier(
                    n_estimators=35, min_samples_leaf=35, random_state=17
                ),
            ),
            (
                "ET",
                ExtraTreesClassifier(
                    n_estimators=35, min_samples_leaf=35, random_state=17
                ),
            ),
            (
                "GB",
                GradientBoostingClassifier(
                    n_estimators=25, max_depth=2, random_state=17
                ),
            ),
        ]:
            method.fit(X[mask & tr[:, None]], Y[mask & tr[:, None]])
            fit(
                cls + " " + name,
                method.predict_proba(X.reshape(N * 11, -1))[:, 1].reshape(N, 11),
                te,
            )
print(len(models), flush=True)
val = (D >= folds[0]) & (D < folds[-2])
test = D >= folds[-2]


def picks(p, cond=mask, rank=None):
    j = np.where(cond, p if rank is None else rank, -np.inf).argmax(1)
    ix = np.arange(N), j
    return j, p[ix], Y[ix], od[ix], cond.any(1)


sel = {n: picks(p) for n, p in models.items()}
for name, score in [
    ("EV", B * od),
    ("Uzlaşma", B - abs(T - F)),
    ("Fiyat dengesi", B * np.sqrt(od)),
    ("Zayıf halka", np.minimum(B, P)),
    ("Model farkı", B - F),
    ("Karma değer", B**2 * od),
    ("Hata payı", B - abs(T - P)),
    ("Medyan taban", np.minimum(B, F)),
    ("Kötümser EV", np.minimum(T, F) * od),
    ("Adil fiyat", B / np.maximum(0.1, F)),
]:
    sel["Seçim " + name] = picks(B, mask, score)


def metrics(n, m, s=None):
    j, p, y, o, a = s if s is not None else sel[n]
    m = m & a
    p, y, o = p[m], y[m], o[m]
    if not len(p):
        return {}
    loss = -y * np.log(p) - (1 - y) * np.log(1 - p)
    return dict(
        name=n,
        n=len(p),
        hits=int(y.sum()),
        rate=float(y.mean()),
        brier=float(((p - y) ** 2).mean()),
        logloss=float(loss.mean()),
        roi=float((o * y - 1).mean()),
        net=float((o * y - 1).sum()),
        ece=float(
            sum(abs((p - y)[(p * 10).astype(int) == b].sum()) for b in range(10))
            / len(p)
        ),
    )


v = {n: metrics(n, val)["logloss"] for n in sel}
best = min(v, key=v.get)
print("best", best, "n", len(sel), flush=True)
results = [
    dict(**metrics(n, test), validation=v[n])
    for n in dict.fromkeys(["REV16", best, *sel])
]
j, p, y, o, a = sel[best]
edges = [1, 1.2, 1.4, 1.6, 1.8, 2, 2.5, 3, 10000]


def bands(z):
    return [
        (
            str(round(l + 0.01, 2)) + ("–" + str(h) if h < 100 else "+"),
            (z > l) & (z <= h),
        )
        for l, h in zip(edges, edges[1:])
    ]


bandsUI = [
    dict(name=name, n=0, hits=0, rate=0, roi=0) | metrics(name, test & m, sel[best])
    for name, m in bands(o)
]
cal = []
for b in range(10):
    m = test & ((p * 10).astype(int) == b)
    if m.any():
        cal.append(
            dict(
                name=f"%{10 * b}–{10 * b + 10}",
                n=int(m.sum()),
                actual=float(y[m].mean()),
                expected=float(p[m].mean()),
            )
        )


def row(i, n):
    idx, pr, hit, odds, _ = sel[n]
    x = A[i]
    l = next(t for t in x["picks"] if t["market"] == K[idx[i]])
    return dict(
        day=x["day"],
        league=str(L[i]),
        fixture=l["fixture"],
        market=l["label"],
        price=float(odds[i]),
        p=float(pr[i]),
        hit=int(hit[i]),
    )


rows = [row(i, best) for i in np.where(test)[0]]
json.dump(
    dict(
        selected=best,
        baseline="REV16",
        models=results,
        bands=bandsUI,
        calibration=cal,
        picks=rows,
    ),
    open("src/desk/results17.json", "w"),
    ensure_ascii=False,
    allow_nan=False,
)
print(results[:2])


def sheet(w, title, head, rows):
    s = w.add_worksheet(title)
    s.freeze_panes(1, 1)
    fmt = w.add_format(
        {
            "bg_color": "#123046",
            "font_color": "#CCFF96",
            "bold": True,
            "valign": "vcenter",
        }
    )
    s.set_row(0, 29)
    s.write_row(0, 0, head, fmt)
    num = w.add_format({"num_format": "0.0000"})
    rows = list(rows)
    for i, r in enumerate(rows, 1):
        for c, val in enumerate(r):
            s.write(i, c, val, num if isinstance(val, float) else None)
    for i, h in enumerate(head):
        s.set_column(
            i,
            i,
            max(
                14,
                len(h) + 4,
                min(
                    78,
                    max(
                        [len(str(r[i])) + 3 for r in rows if isinstance(r[i], str)]
                        + [0]
                    ),
                ),
            ),
        )
    s.autofilter(0, 0, len(rows), len(head) - 1)


head = [
    "Seçenek",
    "Maç",
    "İsabet",
    "Başarı",
    "Brier",
    "Log Loss",
    "ROI",
    "Net",
    "ECE 10",
]


def book(n):
    return xlsxwriter.Workbook(
        out / ("OZBET_REV17_" + n + ".xlsx"), {"strings_to_formulas": False}
    )


with book("Deneyler") as w:
    sheet(
        w,
        "Kontrol",
        ["No"]
        + head
        + [
            "Doğrulama LL",
            "Brier farkı",
            "Kapsam",
            "Karar",
            "İlk havuz",
            "Doğrulama",
            "Son eğitim havuzu",
            "Kontrol başlangıcı",
            "Bitiş",
        ],
        [
            [
                i,
                *r.values(),
                r["brier"] - results[0]["brier"],
                r["n"] / int(test.sum()),
                "Referans"
                if i == 1
                else "En düşük doğrulama kaybı, sanal"
                if i == 2
                else "Seçilmedi, doğrulama kaybı",
                int((D < folds[0]).sum()),
                int(val.sum()),
                int((D < folds[-2]).sum()),
                folds[-2],
                str(max(D)),
            ]
            for i, r in enumerate(results, 1)
        ],
    )
    sheet(
        w,
        "İleri doğrulama",
        ["Başlangıç", "Bitiş hariç", "Önceki maçlar"] + head,
        [
            [s, e, int((D < s).sum()), *metrics(n, (D >= s) & (D < e)).values()]
            for n in sel
            for s, e in zip(folds, folds[1:])
        ],
    )
    sheet(
        w,
        "Yöntem",
        ["Konu", "Açıklama"],
        [
            ["Arşiv", "5 Kasım – 18 Aralık 2026. REV16 uygun adayları sabit."],
            ["Birim", "Her maçta tek seçim, bir sanal birim. ROI ve isabet ondalık."],
            [
                "Eğitim",
                "Önceki maç havuzu üst sınırdır. Sabit formüllerde eğitim yapılmaz.",
            ],
            [
                "Hedef",
                "Doğrulama döneminde en düşük ikili log kaybı. Son test seçime katılmadı.",
            ],
            [
                "Sınır",
                "İkili skorlar tüm pazarı temsil etmez. Uç ve harman skorları normalize edilmedi.",
            ],
            ["ML", "LR lojistik, RF orman, ET ekstra ağaçlar, GB gradyan artırma."],
            [
                "Eksikler",
                "Form yoksa nötr, takım istatistiği yoksa temel gol beklentisi.",
            ],
            ["Karar", "Çoklu deneme ve tekrar kullanılan arşiv nedeniyle terfi yok."],
        ],
    )
compare = ["REV16", best]
categories = []
for n in compare:
    for label, g in zip(["MS", "2,5", "KG", "1,5", "3,5"], G):
        valid = np.zeros_like(mask)
        valid[:, g] = mask[:, g]
        categories.append([label, *metrics(n, test, picks(models[n], valid)).values()])
with book("Backtest") as w:
    sheet(
        w,
        "Maçlar",
        [
            "Sürüm",
            "Gün",
            "Lig",
            "Maç",
            "Pazar",
            "Oran",
            "Tahmin",
            "İsabet",
            "Skor",
            "Brier",
            "Net",
            "Tahmin anı TSİ",
            "Başlangıç",
            "Takım istatistiği",
            "Arşiv kimliği",
            "Model kaynağı",
            "Hata izleme",
        ],
        [
            [
                n,
                *r.values(),
                "-".join(map(str, A[i]["ft"])),
                (r["p"] - r["hit"]) ** 2,
                r["price"] * r["hit"] - 1,
                datetime.fromtimestamp(
                    A[i]["at"] / 1000, timezone(timedelta(hours=3))
                ).isoformat(),
                A[i]["pre"]["kickoff"],
                "Var" if S[i] else "Eksik",
                A[i]["pre"]["id"],
                A[i]["pre"]["provenance"]["model"]["source"],
                "İsabet"
                if r["hit"]
                else "Yüksek olasılıkta kayıp"
                if r["p"] >= 0.75
                else "Neden belirsiz",
            ]
            for i in np.where(test)[0]
            for n in compare
            for r in [row(i, n)]
        ],
    )
    sheet(w, "Pazar", ["Pazar"] + head, categories)
    sheet(
        w,
        "Oran",
        ["Bant"] + head,
        [
            [
                name,
                *list(
                    (
                        metrics(n, test & m)
                        or dict(
                            name=n,
                            n=0,
                            hits=0,
                            rate="",
                            brier="",
                            logloss="",
                            roi="",
                            net="",
                            ece="",
                        )
                    ).values()
                ),
            ]
            for n in compare
            for name, m in bands(sel[n][3])
        ],
    )
    sheet(
        w,
        "Lig",
        ["Lig"] + head,
        [
            [str(l), *metrics(n, test & (L == l)).values()]
            for l in np.unique(L[test])
            for n in compare
        ],
    )
    sheet(
        w,
        "Kalibrasyon",
        ["Sürüm", "Alt dahil", "Üst hariç", "Maç", "Beklenen", "Gerçek"],
        [
            [
                n,
                b / 10,
                (b + 1) / 10,
                int(m.sum()),
                float(sel[n][1][m].mean()),
                float(sel[n][2][m].mean()),
            ]
            for n in compare
            for b in range(10)
            for m in [test & ((sel[n][1] * 10).astype(int) == b)]
            if m.any()
        ],
    )
rng = np.random.default_rng(17)
days = np.unique(D[test])
draws = rng.integers(len(days), size=(5000, len(days)))


def interval(d):
    daily = np.array([[d[D == k].sum(), (D == k).sum()] for k in days])
    z = daily[draws].sum(1)
    return " / ".join(
        f"{q:.5f}" for q in np.quantile(z[:, 0] / z[:, 1], [0.025, 0.975])
    )


_, p0, y0, _, _ = sel["REV16"]
notes = f"""5 Kasım – 18 Aralık 2026. {N} maç, ilk havuz {int((D < folds[0]).sum())}, doğrulama {int(val.sum())}, son test {int(test.sum())}. İleri doğrulama 21 Kasım, 28 Kasım, 5 Aralık. Son test 8–18 Aralık. Her dönem yalnız daha eski tarihli maçlarla güncellendi.
97 olasılık veya skor kuralı ve 10 seçim yöntemi. REV16 dahil. En düşük doğrulama log kaybı {best}. Tek seçimler üzerinde ölçüm. Model terfisi yok. 107 denemede seçilim riski ve eski arşivin tekrar kullanılması yeni veri gerektiriyor.
REV16 ve aday sırasıyla {int(y0[test].sum())} ve {int(y[test].sum())} isabet. Brier {results[0]["brier"]:.5f} ve {metrics(best, test)["brier"]:.5f}. İkili log kaybı {results[0]["logloss"]:.5f} ve {metrics(best, test)["logloss"]:.5f}. On eşit olasılık bandında ağırlıklı mutlak kalibrasyon hatası {results[0]["ece"]:.5f} ve {metrics(best, test)["ece"]:.5f}. Net {results[0]["net"]:.2f} ve {metrics(best, test)["net"]:.2f} birim.
Gün bloklu 5.000 tekrar, {len(days)} test günü. İsabet farkı %95 aralık {interval(y - y0)}. Brier farkı %95 aralık {interval((p - y) ** 2 - (p0 - y0) ** 2)}. Az gün nedeniyle keşifsel.
İlk yarı ve olay bazlı nedenler doğrulanamadı. Marjsız piyasa, ters oranların pazar içinde normalizasyonudur. Bağımsız ek bilgi gösterilemedi.
"""
for label, n, count, hits, *_ in categories:
    notes += f"{label} • {n} • {hits}/{count}\n"
print(notes)
if len(sys.argv) > 2:
    Path(sys.argv[2]).write_text(notes)
