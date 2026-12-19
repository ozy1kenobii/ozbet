from datetime import datetime, date, timedelta
import numpy as np
import pytest
from ozbet import config, pro
from ozbet.model.season12 import State, matrix, core, sequential
from ozbet.model.scenario12 import scenarios, external, details, referee_history
from ozbet.archive12 import load
from ozbet.sources.open_feeds import game
from ozbet.agents.singles import identity
from ozbet.run import _write

now = datetime(2026, 12, 19, 12, tzinfo=config.TZ)


def fixture():
    return dict(
        id="a",
        league="TR1",
        home={"name": "Aaa"},
        away={"name": "Bbb"},
        kickoff=(now + timedelta(hours=2)).isoformat(),
        code="abc",
        status="scheduled",
        odds={"1": 2.0, "X": 3.1, "2": 4.0},
    )


def observation(m):
    return dict(
        id=m["id"],
        identity=list(identity(m)),
        code=m["code"],
        kickoff=m["kickoff"],
        created=now.isoformat(),
        oddsAt=now.isoformat(),
        odds=[2.0, 3.1, 4.0],
        reasons=[],
        models={"Birleşik": [0.5, 0.3, 0.2]},
    )


def test_archive_no_same_day_clashes():
    archive = load()
    pairs = set()
    assert len(archive["rows"]) > 50000 and archive["rows"] == sorted(archive["rows"])
    for d, lg, h, a, i, j in archive["rows"]:
        assert d < "2026-07-01" and i >= 0 and j >= 0
        for name in (h, a):
            assert (d, lg, name) not in pairs
            pairs.add((d, lg, name))
    assert len(archive["events"]) == 881


def test_forward_features():
    rows = [
        ["2020-08-02", "L", "a", "b", 0, 1],
        ["2020-08-02", "L", "c", "d", 3, 0],
        ["2020-08-05", "L", "a", "d", 0, 2],
    ]
    X = matrix(rows, State())
    rows[0][-1] = 7
    Y = matrix(rows, State())
    assert np.array_equal(X[:2], Y[:2]) and not np.array_equal(X[2], Y[2])
    for p in core(X).values():
        assert np.allclose(p.sum(1), 1) and p.min() >= 0


def test_month_block_has_no_future_labels():
    S = np.array([[[0.8, 0.1, 0.1]] * 4, [[0.1, 0.1, 0.8]] * 4])
    months = ["a", "a", "b", "c"]
    a, _ = sequential(S, np.array([0, 0, 2, 2]), months)
    b, _ = sequential(S, np.array([0, 2, 2, 2]), months)
    assert np.array_equal(a[:2], b[:2]) and not np.array_equal(a[2], b[2])


@pytest.mark.parametrize("fav", [0, 2])
def test_scenario_direction_and_mass(fav):
    s = scenarios(1.4, 1.4, fav)
    assert len(s) == 14 and all(abs(sum(m["p"]) - 1) < 2e-6 and min(m["p"]) >= 0 for m in s)
    assert s[1]["p"][fav] > s[0]["p"][fav] > s[2]["p"][fav]
    assert s[4]["p"][0] < s[5]["p"][0] and s[3]["p"][1] > s[0]["p"][1]
    assert s[6]["p"][0] < s[0]["p"][0]


def test_referee():
    rows = [dict(date="2026-12-17", referee="Test", hf=11, af=14)]
    assert referee_history(rows * 2, "Test", now.date()) == dict(n=1, mean=25)
    assert not referee_history(rows, "Test", date(2026, 12, 17))


def test_source_gate():
    m = fixture()
    s = dict(
        code="abc",
        kickoff=m["kickoff"],
        identity=list(identity(m)),
        at=now.isoformat(),
        source="https://example.org/public",
        permitted=True,
        crowd=dict(unit="tickets", n=180, region="TR", p={"1": 0.4, "X": 0.4, "2": 0.2}),
        home=dict(
            confirmed=True, xi=["T" + str(i) for i in range(11)], leaderPoints=19, coachSince="2026-12-18"
        ),
    )
    m["table"] = {"home": dict(pts=16)}
    z = external(m, s, now)
    assert z["crowd"]["n"] == 180 and z["home"]["coachDays"] == 1 and len(z["home"]["xi"]) == 11
    assert details(m, (str(now.date()), "TR1", "aaa", "bbb"), [], z)["sides"][0]["leaderPointsGap"] == [
        0,
        -2,
        -3,
    ]
    for bad in [
        dict(code="wrong"),
        dict(identity=[]),
        dict(permitted=False),
        dict(at=(now + timedelta(minutes=1)).isoformat()),
        dict(at=(now - timedelta(hours=3)).isoformat()),
        dict(source="bad"),
    ]:
        assert external(m, s | bad, now) == {}
    s["home"]["xi"] = ["R"] * 11
    s["crowd"]["p"]["X"] = 0.5
    z = external(m, s, now)
    assert "crowd" not in z and "xi" not in z["home"]


def test_no_stale_or_started_observation():
    m = fixture()

    def reasons(t):
        return pro.decision(m, t.isoformat(), now, [8, 8], {}, 0.1)

    assert not reasons(now)
    assert reasons(now - timedelta(minutes=121)) and reasons(now + timedelta(seconds=1))
    m["kickoff"] = (now + timedelta(minutes=59)).isoformat()
    assert reasons(now)


def test_conflict():
    t = now.date() - timedelta(days=1)
    a = game("TR1", t, "Aaa", "Bbb", [1, 1], "one")
    b = game("TR1", t, "Aaa", "Bbb", [1, 0], "two")
    assert pro.recent([a, a], now.date())[1] == 0
    assert pro.recent([a, b], now.date()) == ([], 1)
    assert pro.recent([a], t) == ([], 0)


def test_lock_and_grade(tmp_path, monkeypatch):
    m = fixture()
    r = observation(m)
    locked = {}
    pro.freeze(locked, r | dict(reasons=["late"]))
    assert not locked
    pro.freeze(locked, r)
    pro.freeze(locked, r | dict(odds=[7, 8, 9]))
    assert locked["a"]["odds"] == r["odds"]
    _write(tmp_path / "pro" / "locked" / "2026-12-19.json", dict(rows=locked, version=pro.VERSION))
    monkeypatch.setattr(pro, "unique_matches", lambda data, day: [m])
    m.update(status="finished", result=dict(ft=[1, 0]))
    assert pro.graded(tmp_path, now.date())["n"] == 0
    tomorrow = now.date() + timedelta(days=1)
    assert pro.graded(tmp_path, tomorrow)["Birleşik"]["net"] == 1
    m["code"] = "moved"
    assert pro.graded(tmp_path, tomorrow)["n"] == 0


def test_adaptive_cap():
    r = {"weights": {"a": 0.5, "b": 0.5}}
    p = [dict(a=[1, 0, 0], b=[0, 1, 0])]
    f = dict(n=99, a=dict(brier=0.2), b=dict(brier=0.8))
    pro.reweight(r, p, f)
    assert "Birleşik" not in p[0]
    pro.reweight(r, p, f | dict(n=1000))
    assert 0.5 < p[0]["Birleşik"][0] <= 0.625
