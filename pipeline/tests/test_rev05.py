from datetime import datetime, timedelta
import pytest
from ozbet import config, context_run as cr
from ozbet.model import context as c, walkforward as wf
from ozbet.agents.singles import identity
from ozbet.run import _write

T = datetime(2026, 12, 19, 11, tzinfo=config.TZ)
K = T + timedelta(hours=4)
P = {"1": 0.5, "X": 0.3, "2": 0.2}
O = {"1": 1.9, "X": 3.3, "2": 4.5}
R = {"1": 0.47, "X": 0.3, "2": 0.23}


def item():
    return dict(
        id="m",
        league="TR1",
        code="9",
        mbs=1,
        home={"name": "Başakşehir"},
        away={"name": "Erzurumspor FK"},
        kickoff=K.isoformat(),
        status="scheduled",
        odds=O,
        forecast=dict(probs=P, p=0.5, outcome="1"),
        stats=dict(home=dict(last_match_date="2026-12-18"), away=dict(last_match_date="2026-12-14")),
        sharp=dict(source="betfair", fetched_at=T.isoformat(), fair=R),
        provenance={
            n: dict(t=T.isoformat(), source="iddaa") for n in ("odds", "stats", "sharp", "squad", "model")
        },
        odds_history=[dict(O, t=T.isoformat()), dict(O, t=(T - timedelta(hours=1)).isoformat())],
    )


def test_distance():
    m = item()
    assert 1040 < c.travel(m)["km"] < 1055
    m["away"]["name"] = "Beşiktaş"
    assert c.travel(m)["km"] == 0
    assert c.travel(dict(m, neutral=True)) is None
    assert c.travel(dict(m, league="ENG1")) is None


def test_gaps_not_assumed():
    m = item()
    assert c.previous(m, T) == [1, 5]
    m["stats"]["home"]["last_match_date"] = "2026-12-20"
    assert c.previous(m, T) == [None, 5]
    assert c.previous(m, T - timedelta(seconds=1)) == [None, None]
    assert "rest" not in c.signals(c.extract(m, T), P)


def test_no_late_sources():
    m = item()
    assert c.reference(m, T)["p"] == R
    assert not c.reference(m, T - timedelta(seconds=1))
    m["sharp"]["notes"] = ["mismatch"]
    assert not c.reference(m, T)
    with pytest.raises(ValueError):
        c.extract(m, K)


def test_no_movement_duplicate_or_late():
    m = item()
    m["odds_history"] += [dict(O, t=(T + timedelta(seconds=1)).isoformat(), **{"1": 9})]
    assert len(c.path(m, T)) == 1
    m["odds_history"][0]["1"] = 2.1
    assert len(c.path(m, T)) == 2
    assert "move" in c.signals(c.extract(m, T), P)
    m["odds_history"].append(dict(O, t=T.isoformat()))
    assert len(c.path(m, T)) == 1


def test_missing_team_is_not_zero_injuries():
    m = item()
    player = {"name": "A B", "key": True, "since": "2026-12-15"}
    m["squad"] = dict(
        fetched_at=T.isoformat(),
        source="transfermarkt",
        home=dict(missing=[player, player, dict(player, name="D X", since="2026-12-29")]),
    )
    x = c.extract(m, T)
    assert x["squad"][0]["n"] == x["squad"][0]["key"] == x["squad"][0]["recent"] == 1
    assert x["squad"][1] is None and "squad" not in c.signals(x, P)
    m["squad"]["away"] = dict(missing=[dict(player, name="F U")])
    assert "squad" in c.signals(c.extract(m, T), P)
    assert c.absences(m, T - timedelta(seconds=1)) == [None, None]


def training():
    return [
        dict(
            day=f"2026-11-{i % 9 + 1:02}",
            available="2026-11-15",
            actual=("1", "X", "2")[i % 3],
            blend=P,
            features={"rest": [0.2, 0, -0.2]},
            league="TR1" if i < 70 else "ENG2",
        )
        for i in range(100)
    ]


def test_no_temporal_leakage():
    rows = training()
    assert not wf.train(rows, "2026-11-15")
    first = wf.train(rows, "2026-11-16")
    assert first["squad"] is None and first["calibration"]["leagues"].keys() == {"TR1"}
    for day, t in [("2026-11-16", "2026-11-01"), ("2026-11-03", "2026-11-16"), ("2026-11-02", None)]:
        rows.append(dict(rows[1], day=day, available=t, actual="1"))
    assert first == wf.train(rows, "2026-11-16")
    out = wf.adjust(rows[0], first)
    assert out["used"] == ["rest", "calibration"]
    assert sum(out["p"].values()) == pytest.approx(1, abs=2e-7)
    assert not wf.adjust(rows[0], first, ["ref"])


def test_paired_evaluation():
    train = training()
    rows = train + [dict(r, day="2026-11-17", available="2026-11-18") for r in train[:10]]
    scores = wf.validate(rows)
    assert scores["all"]["n"] == scores["by_league"]["TR1"]["n"] == 10
    assert scores["move"] == {"n": 0}
    assert scores["all"]["interval"] is None


def test_archive_link():
    m = dict(item(), result={"ft": [1, 0]})
    row = dict(
        ko=m["kickoff"], lg=m["league"], code=m["code"], ft=[1, 0], rts=(K + timedelta(hours=3)).isoformat()
    )
    assert cr.available(m, {"m": [row]}) == str(T.date())
    for bad in (dict(code="x"), dict(lg="TR2"), dict(ft=[0, 1]), dict(rts=T.isoformat())):
        assert cr.available(m, {"m": [dict(row, **bad)]}) is None
    assert cr.available(m, {"m": [row, row]}) is None


def write_pair(tmp, m):
    d = T.date()
    _write(tmp / f"{d}.json", dict(matches=[m]))
    _write(
        tmp / "lab" / f"{d}.json",
        dict(
            mode="live",
            rows={
                "m": dict(
                    identity=list(identity(m)),
                    at=T.isoformat(),
                    kickoff=m["kickoff"],
                    code="9",
                    market=R,
                    blend=P,
                )
            },
        ),
    )


def test_first_lock_persists_and_later_source_is_only_an_observation(tmp_path):
    m = item()
    write_pair(tmp_path, m)
    models = wf.train(training(), str(T.date()))
    first = cr.observe(tmp_path, T.date(), T, models)["rows"]["m"]
    assert first["trial"] and len(first["refs"]) == 1
    later = T + timedelta(minutes=30)
    m["sharp"]["fetched_at"] = m["provenance"]["sharp"]["t"] = later.isoformat()
    m["sharp"]["fair"] = P
    write_pair(tmp_path, m)
    for t in [later, later, K]:
        r = cr.observe(tmp_path, T.date(), t, {})["rows"]["m"]
        assert len(r["refs"]) == 2 and r["trial"] == first["trial"] and r["context"]["ref"]["p"] == R
    m.update(status="finished", result={"ft": [2, 0]})
    write_pair(tmp_path, m)
    assert len(list(cr.completed(tmp_path, T.date() + timedelta(days=1), {}))) == 1


def test_no_new_trial_late(tmp_path):
    write_pair(tmp_path, item())
    row = cr.observe(tmp_path, T.date(), K - timedelta(minutes=59), wf.train(training(), str(T.date())))[
        "rows"
    ]["m"]
    assert row["trial"] is None
