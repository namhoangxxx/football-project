import os
import re
import sys
import time
import unicodedata
from datetime import datetime, timedelta, timezone
import requests
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").strip()
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "").strip()
ODDS_API_KEY = os.environ.get("ODDS_API_KEY", "").strip()

if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError("Thiếu SUPABASE_URL hoặc SUPABASE_KEY trong biến môi trường / .env!")

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

ODDS_API_SPORTS = {
    "Premier League": "soccer_epl",
    "Primera Division": "soccer_spain_la_liga",
    "La Liga": "soccer_spain_la_liga",
    "Serie A": "soccer_italy_serie_a",
    "Bundesliga": "soccer_germany_bundesliga",
    "Ligue 1": "soccer_france_ligue_one",
    "UEFA Champions League": "soccer_uefa_champs_league",
    "Champions League": "soccer_uefa_champs_league",
    "UEFA Europa League": "soccer_uefa_europa_league",
    "Europa League": "soccer_uefa_europa_league",
    "UEFA Conference League": "soccer_uefa_europa_conference_league",
    "UEFA Europa Conference League": "soccer_uefa_europa_conference_league",
    "Conference League": "soccer_uefa_europa_conference_league",
}

ESPN_SLUGS = {
    "Premier League": "eng.1",
    "Primera Division": "esp.1",
    "La Liga": "esp.1",
    "Serie A": "ita.1",
    "Bundesliga": "ger.1",
    "Ligue 1": "fra.1",
    "UEFA Champions League": "uefa.champions",
    "Champions League": "uefa.champions",
    "UEFA Europa League": "uefa.europa",
    "Europa League": "uefa.europa",
    "UEFA Conference League": "uefa.europa.conf",
    "UEFA Europa Conference League": "uefa.europa.conf",
    "Conference League": "uefa.europa.conf",
}

PREFERRED_BOOKS = ("pinnacle", "betfair_ex_eu", "onexbet", "bet365", "williamhill")
STOPWORDS_RE = re.compile(r"\b(fc|cf|sc|ac|as|afc|ssc|rc|rcd|ud|cd|sv|vfl|vfb|tsg|fsv|rb|bsc|1\.|de|la|real|club|hotspur|1907)\b")
HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}

TEAM_ALIASES = {
    "man city": "manchester city",
    "man united": "manchester united",
    "man utd": "manchester united",
    "nottingham": "nottingham forest",
    "nottm forest": "nottingham forest",
    "brighton hove": "brighton and hove albion",
    "brighton": "brighton and hove albion",
    "wolves": "wolverhampton wanderers",
    "wolverhampton": "wolverhampton wanderers",
    "spurs": "tottenham hotspur",
    "tottenham": "tottenham hotspur",
    "madrid": "real madrid",
    "sociedad": "real sociedad",
    "betis": "real betis",
    "barca": "barcelona",
    "atleti": "atletico madrid",
    "atletico": "atletico madrid",
    "celta": "celta vigo",
    "inter": "inter milan",
    "internazionale": "inter milan",
    "internazionale milano": "inter milan",
    "milan": "ac milan",
    "bayern": "bayern munich",
    "bayern munchen": "bayern munich",
    "dortmund": "borussia dortmund",
    "m gladbach": "borussia monchengladbach",
    "mgladbach": "borussia monchengladbach",
    "monchengladbach": "borussia monchengladbach",
    "leverkusen": "bayer leverkusen",
    "frankfurt": "eintracht frankfurt",
    "bremen": "werder bremen",
    "hsv": "hamburger sv",
    "koln": "fc koln",
    "psg": "paris saint germain",
    "paris sg": "paris saint germain",
    "santander": "racing santander",
}

ODDS_API_WINDOW_HOURS = 72
MIN_CREDIT_RESERVE = 15


def norm_team(name: str) -> str:
    s = "".join(ch for ch in unicodedata.normalize("NFD", (name or "").lower()) if unicodedata.category(ch) != "Mn")
    s = s.replace("'", " ").replace("-", " ")
    s = STOPWORDS_RE.sub(" ", s)
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    return TEAM_ALIASES.get(s, s)


def teams_match(a: str, b: str) -> bool:
    na, nb = norm_team(a), norm_team(b)
    if not na or not nb:
        return False
    if na == nb or na in nb or nb in na:
        return True
    ta, tb = set(na.split()), set(nb.split())
    return len(ta & tb) >= 2


def parse_iso_utc(raw: str | None) -> datetime | None:
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        return None


def american_to_decimal(american: float | int | None) -> float | None:
    if american is None:
        return None
    try:
        val = float(american)
    except (TypeError, ValueError):
        return None
    if val == 0:
        return None
    if val > 0:
        return round(1.0 + val / 100.0, 3)
    return round(1.0 + 100.0 / abs(val), 3)


def load_team_map_entries() -> dict[int, dict]:
    try:
        res = (
            supabase.table("team_map")
            .select("football_data_id,espn_id,team_name,espn_name")
            .execute()
        )
        mapping: dict[int, dict] = {}
        for r in res.data or []:
            fd_id = r.get("football_data_id")
            if fd_id is not None:
                mapping[int(fd_id)] = r
        return mapping
    except Exception:
        return {}


def get_team_candidate_names(raw_name: str, fd_id: int | None, team_map: dict[int, dict]) -> list[str]:
    names = [raw_name]
    entry = team_map.get(int(fd_id)) if fd_id else None
    if entry:
        if entry.get("espn_name"):
            names.append(str(entry["espn_name"]))
        if entry.get("team_name"):
            names.append(str(entry["team_name"]))
    return [n for n in names if n]


def match_any_name(candidates: list[str], target_name: str) -> bool:
    return any(teams_match(c, target_name) for c in candidates)


def is_kickoff_close(ev_time_raw: str | None, target_kickoff: datetime | None, max_hours: float = 16.0) -> bool:
    if not target_kickoff or not ev_time_raw:
        return True
    ev_dt = parse_iso_utc(ev_time_raw)
    if not ev_dt:
        return True
    return abs((ev_dt - target_kickoff).total_seconds()) <= max_hours * 3600


def parse_the_odds_event(
    ev: dict,
    home_candidates: list[str],
    away_candidates: list[str],
) -> dict | None:
    bookmakers = ev.get("bookmakers") or []
    if not bookmakers:
        return None
    bookmakers_sorted = sorted(
        bookmakers,
        key=lambda b: PREFERRED_BOOKS.index(b.get("key", "")) if b.get("key", "") in PREFERRED_BOOKS else 99,
    )
    book = bookmakers_sorted[0]
    markets = {m["key"]: m.get("outcomes") or [] for m in (book.get("markets") or [])}

    # Khởi tạo đủ toàn bộ cột giống extract_espn_odds để tránh lỗi lệch key khi batch upsert
    row: dict = {
        "provider": book.get("title") or book.get("key") or "TheOddsAPI",
        "handicap_line": None,
        "home_handicap_odds": None,
        "away_handicap_odds": None,
        "goal_line": None,
        "over_odds": None,
        "under_odds": None,
        "home_win_odds": None,
        "draw_odds": None,
        "away_win_odds": None,
    }
    for o in markets.get("spreads", []):
        if match_any_name(home_candidates, o.get("name", "")):
            row["handicap_line"] = o.get("point")
            row["home_handicap_odds"] = o.get("price")
        elif match_any_name(away_candidates, o.get("name", "")):
            row["away_handicap_odds"] = o.get("price")

    for o in markets.get("totals", []):
        if str(o.get("name", "")).lower() == "over":
            row["goal_line"] = o.get("point")
            row["over_odds"] = o.get("price")
        elif str(o.get("name", "")).lower() == "under":
            row["under_odds"] = o.get("price")

    return row if any(row[k] is not None for k in ("handicap_line", "goal_line")) else None


def fetch_the_odds_by_league(sport_key: str) -> tuple[list[dict], int | None, bool]:
    if not ODDS_API_KEY:
        return [], None, True

    url = f"https://api.the-odds-api.com/v4/sports/{sport_key}/odds"
    params = {
        "apiKey": ODDS_API_KEY,
        "regions": "eu",
        "markets": "spreads,totals",
        "oddsFormat": "decimal",
    }
    try:
        resp = requests.get(url, params=params, timeout=20)
        rem_raw = resp.headers.get("x-requests-remaining")
        remaining = int(float(rem_raw)) if rem_raw is not None else None
        if remaining is not None:
            print(f"TheOddsAPI [{sport_key}] remaining credits: {remaining}")

        if resp.status_code in (401, 402, 429):
            print(f"TheOddsAPI tạm dừng ({resp.status_code}), chuyển sang fallback ESPN miễn phí.")
            return [], remaining, True
        if resp.status_code != 200:
            return [], remaining, False

        blocked = remaining is not None and remaining <= MIN_CREDIT_RESERVE
        return resp.json() or [], remaining, blocked
    except Exception:
        return [], None, False


def fetch_espn_odds_for_date(slug: str, date_ymd: str) -> list[dict]:
    url = f"https://site.api.espn.com/apis/site/v2/sports/soccer/{slug}/scoreboard?dates={date_ymd}"
    try:
        resp = requests.get(url, headers=HEADERS, timeout=15)
        if resp.status_code != 200:
            return []
        return resp.json().get("events") or []
    except Exception:
        return []


def extract_espn_odds(event: dict) -> dict | None:
    comp = (event.get("competitions") or [{}])[0]
    odds_list = comp.get("odds") or []
    if not odds_list:
        return None
    odds = odds_list[0]
    home_odds = odds.get("homeTeamOdds") or {}
    away_odds = odds.get("awayTeamOdds") or {}
    draw_odds = odds.get("drawOdds") or {}
    spread = odds.get("spread")

    if spread is not None and home_odds.get("favorite") is False and float(spread) < 0:
        spread = abs(float(spread))

    row = {
        "provider": (odds.get("provider") or {}).get("name") or "ESPN Odds",
        "handicap_line": float(spread) if spread is not None else None,
        "home_handicap_odds": american_to_decimal(home_odds.get("spreadOdds")),
        "away_handicap_odds": american_to_decimal(away_odds.get("spreadOdds")),
        "goal_line": float(odds["overUnder"]) if odds.get("overUnder") is not None else None,
        "over_odds": american_to_decimal(odds.get("overOdds")),
        "under_odds": american_to_decimal(odds.get("underOdds")),
        "home_win_odds": american_to_decimal(home_odds.get("moneyLine")),
        "draw_odds": american_to_decimal(draw_odds.get("moneyLine")),
        "away_win_odds": american_to_decimal(away_odds.get("moneyLine")),
    }
    if any(row[k] is not None for k in ("handicap_line", "goal_line", "home_win_odds")):
        return row
    return None


def load_existing_odds_map(event_ids: list[str]) -> dict[str, dict]:
    if not event_ids:
        return {}
    try:
        res = (
            supabase.table("match_odds")
            .select("event_id,provider,updated_at")
            .in_("event_id", event_ids)
            .execute()
        )
        return {str(r["event_id"]): r for r in (res.data or [])}
    except Exception:
        return {}


def is_odds_fresh(existing: dict | None, kickoff: datetime | None, now: datetime) -> bool:
    if not existing:
        return False
    updated_at = parse_iso_utc(existing.get("updated_at"))
    if not updated_at:
        return False
    age_hours = (now - updated_at).total_seconds() / 3600
    hours_to_kickoff = ((kickoff - now).total_seconds() / 3600) if kickoff else 48
    min_refresh_hours = 10 if hours_to_kickoff <= 24 else 18
    return age_hours < min_refresh_hours


def sync_match_odds(sync_all: bool = False):
    now = datetime.now(timezone.utc)
    until = (now + timedelta(days=7)).isoformat()
    res = (
        supabase.table("matches")
        .select("event_id,home_team,away_team,home_team_id,away_team_id,league,match_time,status")
        .in_("status", ["SCHEDULED", "TIMED", "NOT_STARTED"])
        .gte("match_time", (now - timedelta(hours=4)).isoformat())
        .lte("match_time", until)
        .execute()
    )
    upcoming = res.data or []
    if not upcoming:
        print("Không có trận sắp đá trong 7 ngày tới để sync odds.")
        return

    team_map = load_team_map_entries()
    existing_map = load_existing_odds_map([str(m["event_id"]) for m in upcoming])
    odds_api_cache: dict[str, list[dict]] = {}
    espn_cache: dict[tuple[str, str], list[dict]] = {}
    odds_api_blocked = not bool(ODDS_API_KEY)
    upserts: list[dict] = []

    for m in upcoming:
        ev_id = str(m["event_id"])
        league = m.get("league") or ""
        home, away = m.get("home_team") or "", m.get("away_team") or ""
        home_fd_id = m.get("home_team_id")
        away_fd_id = m.get("away_team_id")
        home_candidates = get_team_candidate_names(home, home_fd_id, team_map)
        away_candidates = get_team_candidate_names(away, away_fd_id, team_map)
        home_espn_id = (team_map.get(int(home_fd_id)) or {}).get("espn_id") if home_fd_id else None
        away_espn_id = (team_map.get(int(away_fd_id)) or {}).get("espn_id") if away_fd_id else None
        kickoff = parse_iso_utc(m.get("match_time"))
        existing = existing_map.get(ev_id)

        if is_odds_fresh(existing, kickoff, now):
            continue

        parsed = None
        within_window = sync_all or (
            kickoff is not None and (kickoff - now).total_seconds() <= ODDS_API_WINDOW_HOURS * 3600
        )
        sport_key = ODDS_API_SPORTS.get(league)

        if not odds_api_blocked and sport_key:
            if sport_key not in odds_api_cache and within_window:
                events, _, blocked = fetch_the_odds_by_league(sport_key)
                odds_api_cache[sport_key] = events
                if blocked:
                    odds_api_blocked = True
                time.sleep(0.3)
            for ev in odds_api_cache.get(sport_key, []):
                if (
                    is_kickoff_close(ev.get("commence_time"), kickoff)
                    and match_any_name(home_candidates, ev.get("home_team", ""))
                    and match_any_name(away_candidates, ev.get("away_team", ""))
                ):
                    parsed = parse_the_odds_event(ev, home_candidates, away_candidates)
                    break

        slug = ESPN_SLUGS.get(league)
        if not parsed and slug and kickoff:
            date_candidates = list(dict.fromkeys([
                kickoff.strftime("%Y%m%d"),
                (kickoff - timedelta(hours=5)).strftime("%Y%m%d"),
            ]))
            espn_events: list[dict] = []
            for d_ymd in date_candidates:
                cache_key = (slug, d_ymd)
                if cache_key not in espn_cache:
                    espn_cache[cache_key] = fetch_espn_odds_for_date(slug, d_ymd)
                    time.sleep(0.25)
                espn_events.extend(espn_cache[cache_key])

            for ev in espn_events:
                if not is_kickoff_close(ev.get("date"), kickoff):
                    continue
                comp = (ev.get("competitions") or [{}])[0]
                competitors = comp.get("competitors") or []
                comp_ids = {
                    int(c.get("team", {}).get("id"))
                    for c in competitors
                    if str(c.get("team", {}).get("id", "")).isdigit()
                }
                id_matched = bool(
                    home_espn_id
                    and away_espn_id
                    and int(home_espn_id) in comp_ids
                    and int(away_espn_id) in comp_ids
                )
                names = [c.get("team", {}).get("displayName", "") for c in competitors]
                name_matched = any(match_any_name(home_candidates, n) for n in names) and any(
                    match_any_name(away_candidates, n) for n in names
                )
                if id_matched or name_matched:
                    parsed = extract_espn_odds(ev)
                    break

        if parsed:
            upserts.append({
                "event_id": ev_id,
                **parsed,
                "updated_at": now.isoformat(),
            })

    if upserts:
        try:
            supabase.table("match_odds").upsert(upserts, on_conflict="event_id").execute()
            print(f"Đã đồng bộ tỷ lệ thị trường cho {len(upserts)} trận sắp tới.")
        except Exception as exc:
            print(f"Chưa thể ghi bảng match_odds: {exc}")
    else:
        print("Không có tỷ lệ thị trường mới cần cập nhật.")


if __name__ == "__main__":
    sync_match_odds(sync_all="--all" in sys.argv)