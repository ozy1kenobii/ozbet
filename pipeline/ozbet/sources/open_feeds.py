"""Anahtarsız kaynaklar. Ham yanıtlar sadece HTTP önbelleğinde tutulur."""

from __future__ import annotations
import csv
import io
import json
from dataclasses import dataclass
from datetime import date, datetime
from functools import lru_cache
from math import isfinite
from zoneinfo import ZoneInfo

from .. import config
from ..agents.singles import valid_ft, instant
from ..teams import team_key
from .open_aliases import ALIASES

OPEN = {
    "TR1": ("tr.1", "Istanbul"),
    "ENG1": ("en.1", "London"),
    "ENG2": ("en.2", "London"),
    "GER1": ("de.1", "Berlin"),
    "FRA1": ("fr.1", "Paris"),
    "ESP1": ("es.1", "Madrid"),
    "ITA1": ("it.1", "Rome"),
}
OL = {"UCL": "ucl", "UEL": "uel2026", "UECL": "uecl2026", "DFB": "dfb", "GER1": "bl1", "GER2": "bl2"}
XG = {
    ("Turkey", "Süper Lig"): "TR1",
    ("England", "Premier League"): "ENG1",
    ("England", "Championship"): "ENG2",
    ("Spain", "La Liga"): "ESP1",
    ("Germany", "Bundesliga"): "GER1",
    ("Germany", "2. Bundesliga"): "GER2",
    ("France", "Ligue 1"): "FRA1",
    ("Italy", "Serie A"): "ITA1",
    ("Italy", "Serie B"): "ITA2",
    ("Belgium", "Jupiler Pro League"): "BEL1",
    ("Netherlands", "Eredivisie"): "NED1",
    ("Brazil", "Serie A"): "BRA1",
    ("Portugal", "Primeira Liga"): "POR1",
    ("Spain", "Segunda División"): "ESP2",
    ("USA", "Major League Soccer"): "USA1",
}
RAW = "https://raw.githubusercontent.com/"
XG_URL = RAW + "ddzyx/xgmind-football-xg-dataset/main/data/european_football_xg_matches.csv"


@lru_cache(maxsize=16000)
def key(name):
    k = team_key(name)
    return ALIASES.get(k, k)


def league(m):
    return "DFB" if m["league"] == "OTHER" and m["league_name"].strip() == "Almanya Kupası" else m["league"]


@dataclass(frozen=True)
class Game:
    lg: str
    day: date
    home: str
    away: str
    ft: tuple
    src: str
    ko: datetime | None = None
    xg: tuple | None = None
    reported: date | None = None

    @property
    def identity(self):
        return self.lg, self.day, self.home, self.away


def game(lg, day, h, a, ft, source, ko=None, xg=None):
    if not valid_ft(ft) or not all(isinstance(n, str) and n.strip() for n in (h, a)):
        return
    h, a = key(h), key(a)
    if h and a and h != a:
        return Game(lg, day, h, a, tuple(ft), source, ko, xg)


def openliga(text, lg, season):
    for m in json.loads(text):
        if (
            m.get("matchIsFinished") is not True
            or m.get("leagueShortcut") != OL[lg]
            or str(m.get("leagueSeason")) != str(season)
        ):
            continue
        ko = instant(m.get("matchDateTimeUTC"))
        # Ne son satır ne en yüksek skor. Uzatma ve penaltı ayrı türler.
        results = [r for r in m["matchResults"] if r.get("resultTypeKind") == "After90Minutes"]
        if not ko or len(results) != 1:
            continue
        r = results[0]
        yield game(
            lg,
            ko.date(),
            m["team1"]["teamName"],
            m["team2"]["teamName"],
            (r["pointsTeam1"], r["pointsTeam2"]),
            "OpenLigaDB",
            ko,
        )


def football(text, lg, season):
    tz = ZoneInfo("Europe/" + OPEN[lg][1])
    for m in json.loads(text)["matches"]:
        score = m.get("score")
        ft = score.get("ft") if isinstance(score, dict) else score
        if not valid_ft(ft):
            continue
        d = date.fromisoformat(m["date"])
        if not date(season, 7, 1) <= d < date(season + 1, 7, 1):
            continue
        ko = None
        if m.get("time"):
            local = datetime.fromisoformat(f"{d}T{m['time']}")
            ko = (local if local.tzinfo else local.replace(tzinfo=tz)).astimezone(config.TZ)
        yield game(lg, ko.date() if ko else d, m["team1"], m["team2"], ft, "OpenFootball", ko)


def shots(text):
    reader = csv.DictReader(io.StringIO(text.lstrip("\ufeff")))
    if not {
        "match_date",
        "league",
        "home_team",
        "away_team",
        "home_score",
        "away_score",
        "xg_home",
        "xg_away",
        "country",
    } <= set(reader.fieldnames or []):
        raise ValueError("XG Mind sütunları değişti")
    for m in reader:
        lg = XG.get((m["country"], m["league"]))
        if not lg:
            continue
        try:
            xg = float(m["xg_home"]), float(m["xg_away"])
            ft = int(m["home_score"]), int(m["away_score"])
            d = date.fromisoformat(m["match_date"])
        except (ValueError, TypeError):
            continue
        if all(isfinite(v) and 0 <= v <= 20 for v in xg):
            yield game(lg, d, m["home_team"], m["away_team"], ft, "XG Mind", xg=xg)


def feeds(asof):
    year = asof.year - int(asof.month < 7)
    yield "xg.csv", "XG Mind", XG_URL, shots, (), 86400
    for lg, code in OL.items():
        yield (
            code + ".json",
            "OpenLigaDB",
            f"https://api.openligadb.de/getmatchdata/{code}/{year}",
            openliga,
            (lg, year),
            14400,
        )
    for lg, (code, _) in OPEN.items():
        for y in (year, year - 1):
            if lg == "TR1" and y == 2026:
                continue  # 2026-27 dosyası mevcut değil
            url = RAW + f"openfootball/football.json/master/{y}-{(y + 1) % 100:02d}/{code}.json"
            yield f"{y}{code}.json", "OpenFootball", url, football, (lg, y), 14400 if y == year else 604800


def read_sources(client, asof, folder=None):
    games = []
    health = []
    for file, source, url, parser, args, ttl in feeds(asof):
        try:
            if folder is None:
                text = client.get(
                    url,
                    ttl=ttl,
                    retries=0,
                    validate=lambda s: s.lstrip("\ufeff \t\r\n").startswith(("[", "{", "match_id,")),
                )
            else:
                text = (folder / file).read_text(encoding="utf-8-sig")
            rows = [
                g
                for g in parser(text, *args)
                if g and g.day < asof and (not g.xg or (asof - g.day).days >= 31)
            ]
            health.append(
                dict(
                    file=file,
                    source=source,
                    n=len(rows),
                    last=str(max(g.day for g in rows)) if rows else None,
                )
            )
            games.extend(rows)
        except Exception as e:
            health.append(dict(file=file, source=source, n=0, error=type(e).__name__))
    return games, health
