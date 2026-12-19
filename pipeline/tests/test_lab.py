from datetime import date, datetime, timedelta
from dataclasses import replace
import json
import pytest
import numpy as np

from ozbet import lab, config, run
from ozbet.sources.open_feeds import football, openliga, shots, game, read_sources
from ozbet.model.uncertainty import history, League, simulate, exact
from ozbet.agents import singles, bulletin
from ozbet.sources.base import Fixture
from ozbet.http import PoliteClient

D = date(2026, 12, 19)
KO = datetime(2026, 12, 19, 18, 0, tzinfo=config.TZ)
g = game("ENG1", D, "Arsenal", "Chelsea", [2, 1], "OpenFootball", KO)


def sample():
    prov = {"source": "nesine", "t": (KO - timedelta(hours=2)).isoformat()}
    return dict(
        id="match",
        code="73",
        mbs=1,
        league="ENG1",
        kickoff=KO.isoformat(),
        home={"name": "Arsenal"},
        away={"name": "Chelsea"},
        status="scheduled",
        odds={"1": 2, "X": 3, "2": 4},
        forecast={"outcome": "1", "probs": {"1": 0.5, "X": 0.25, "2": 0.25}, "p": 0.5},
        provenance={k: prov for k in ("model", "fixture", "odds")},
    )


@pytest.mark.parametrize("score", [[2, 1], {"ft": [2, 1], "ht": [1, 0]}])
def test_two_football_formats(score):
    doc = {"matches": [dict(date=str(D), team1="Arsenal", team2="Chelsea", time="15:00", score=score)]}
    assert list(football(json.dumps(doc), "ENG1", 2026)) == [g]


@pytest.mark.parametrize("finished,normal,n", [(False, 1, 0), (True, 0, 0), (True, 1, 1), (True, 2, 0)])
def test_only_90_minutes(finished, normal, n):
    r = dict(resultTypeKind="After90Minutes", pointsTeam1=3, pointsTeam2=3)
    x = dict(
        leagueSeason=2026,
        leagueShortcut="dfb",
        matchIsFinished=finished,
        matchDateTimeUTC="2026-12-19T15:00:00Z",
        team1={"teamName": "Bayern"},
        team2={"teamName": "Dortmund"},
        matchResults=[r] * normal + [dict(r, resultTypeKind="AfterExtraTime", pointsTeam2=5)],
    )
    games = list(openliga(json.dumps([x]), "DFB", 2026))
    assert len(games) == n
    if n:
        assert games[0].ft == (3, 3) and games[0].ko == KO


@pytest.mark.parametrize("age,expected", [(30, 0), (31, 1), (0, 0), (-1, 0)])
def test_xg_delay(age, expected):
    t = "match_date,league,country,home_team,away_team,home_score,away_score,xg_home,xg_away\n"
    text = t + f"{D - timedelta(days=age)},Süper Lig,Turkey,Konyaspor,Trabzonspor,0,2,0.45,1.3\n"
    assert len(history(list(shots(text)), D)) == expected


def test_conflict_and_duplicates():
    row = replace(g, day=D - timedelta(days=3))
    assert history([row, row], D) == [row]
    assert history([row, replace(row, ft=(1, 0))], D) == []
    assert history([row, replace(row, away="wolves")], D) == []
    assert history([row, g], D) == [row]
    assert history([replace(row, reported=D)], D) == []
    assert history([replace(row, reported=D - timedelta(days=1))], D)


@pytest.mark.parametrize(
    "rows,status",
    [
        ([g], "candidate"),
        ([g, g], "candidate"),
        ([g, replace(g, ko=KO + timedelta(minutes=135))], "time"),
        ([g, replace(g, src="other")], "matched"),
        ([g, replace(g, src="other", ft=(2, 2))], "conflict"),
    ],
)
def test_score_candidates(rows, status):
    assert lab.check(sample(), {g.identity: rows}) == status


def dataset():
    return [replace(g, day=D - timedelta(days=i * 3), ko=None, ft=(i % 4, i % 3)) for i in range(1, 70)]


def test_parameters_and_no_lookahead():
    rows = dataset()
    m = League(rows, D)
    p = m.predict(g.home, g.away, "match")
    assert p == League(rows + [g, replace(g, day=D + timedelta(days=1), ft=(15, 0))], D).predict(
        g.home, g.away, "match"
    )
    assert p["draws"] == 20000 and p["gap"] < 0.025
    assert sum(p["probs"].values()) == pytest.approx(1, abs=0.00001)
    assert all(p["low"][k] <= p["probs"][k] <= p["high"][k] for k in p["probs"])
    assert p["scenarios"][0]["1"] < p["probs"]["1"]
    assert p["scenarios"][1]["2"] < p["probs"]["2"]
    assert not League(rows[:5], D).predict(g.home, g.away, "match")
    assert not m.predict("unknown", g.away, "match")


def test_mc_normalization():
    v = np.full(500, 1.5)
    p = exact(v, v, -0.06)
    assert np.allclose(p.sum(axis=1), 1) and np.allclose(p[:, 0], p[:, 2])
    for seed in (1, 2, 3):
        assert simulate(v, v, np.random.default_rng(seed))["gap"] < 0.025


def test_missing_sources_isolated(tmp_path):
    (tmp_path / "ucl.json").write_text("invalid")
    rows, states = read_sources(None, D, tmp_path)
    assert not rows and all(r["error"] for r in states)


def test_no_network_on_offline_cache_miss(tmp_path, monkeypatch):
    client = PoliteClient(tmp_path)

    def fail(*a, **kw):
        pytest.fail("network")

    monkeypatch.setattr(client, "_network", fail)
    with pytest.raises(FileNotFoundError):
        run._offline_get(client.get)("https://example.com")


def test_early_immutable_and_grading(tmp_path, monkeypatch):
    now = KO - timedelta(minutes=61)

    class Clock(datetime):
        @classmethod
        def now(cls, tz):
            return now

    monkeypatch.setattr(lab, "datetime", Clock)
    m = sample()

    def write():
        run._write(tmp_path / f"{D}.json", {"matches": [m]})

    write()
    data = {"ENG1": dataset()}
    assert lab.day_file(tmp_path, D, data, now, False) == 1
    path = tmp_path / "lab" / f"{D}.json"
    first = path.read_bytes()
    m["odds"]["1"] = 1.6
    write()
    assert lab.day_file(tmp_path, D, data, now, False) == 1 and first == path.read_bytes()
    with pytest.raises(ValueError):
        lab.day_file(tmp_path, D, data, now, True)
    m.update(status="finished", result={"ft": [2, 1]})
    write()
    rep, _ = lab.audit(tmp_path, D + timedelta(days=1), {}, False)
    assert rep["forward"]["n"] == 1
    m["code"] = "new"
    write()
    rep, _ = lab.audit(tmp_path, D + timedelta(days=1), {}, False)
    assert not rep["forward"]["n"]


def test_late_prediction_rejected(tmp_path):
    run._write(tmp_path / f"{D}.json", {"matches": [sample()]})
    assert lab.day_file(tmp_path, D, {"ENG1": dataset()}, KO - timedelta(minutes=59), False) == 0
    with pytest.raises(ValueError):
        lab.day_file(tmp_path, D, {"ENG1": dataset()}, KO, True)


def test_replay_has_no_prematch_timestamp(tmp_path):
    run._write(tmp_path / f"{D}.json", {"matches": [sample()]})
    assert lab.day_file(tmp_path, D, {"ENG1": dataset()}, KO, True) == 1
    assert lab.read(tmp_path / "lab" / f"{D}.json", {})["rows"]["match"]["at"] is None


def test_freeze():
    first = sample()
    late = dict(first, status="finished", result={"ft": [2, 1]}, forecast=None)
    assert singles.freeze_started(first, late)["forecast"] == first["forecast"]
    assert singles.freeze_started(first, dict(late, code="changed"))["identity_conflict"]
    assert not singles.snapshot(first, KO)
    assert not singles.snapshot(dict(first, score_conflict=True), KO - timedelta(minutes=10))


def test_no_time_merge():
    a = Fixture("ENG1", "Premier", KO, "Arsenal", "Chelsea", "iddaa", "t", mbs=1)
    b = replace(a, kickoff=KO + timedelta(minutes=135), source="nesine", odds={"1": 2.1}, extra={})
    merged = bulletin.merge([a], [b])[0]
    assert not merged.odds and merged.extra["identity_conflict"]
