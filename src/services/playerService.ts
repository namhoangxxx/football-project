import { FOOTBALL_DATA_API_KEY, SUPABASE_HEADERS, SUPABASE_URL } from '../config/supabase';
import { Match } from '../types/football';
import { MatchEventItem, TeamLineup } from '../types/matchDetail';
import { normalizePositionCode, PlayerPositionCode } from '../utils/playerPosition';
import { MarketValueInfo } from '../utils/playerProfileHelper';
import { isSameClubName, isSamePlayerName, normalizeSearchText } from '../utils/textNormalize';
import { getFullSeasonMatches } from './seasonHistoryService';

export type PlayerIdSource = 'ESPN' | 'FOOTBALL_DATA' | 'INTERNAL';

export interface PlayerMatchHistoryItem {
  eventId: string | number;
  opponent: string;
  score: string;
  role: 'Đá chính' | 'Dự bị';
  goals: number;
  assists: number;
}

export interface PlayerProfileSummary {
  name: string;
  fullName?: string;
  number: number;
  pos: PlayerPositionCode;
  teamName: string;
  teamLogoUrl?: string;
  nationality?: string;
  dateOfBirth?: string;
  age?: number;
  height?: string;
  heightCm?: number | string;
  preferredFoot?: string;
  marketValue?: MarketValueInfo;
  photoUrl?: string;
  starts: number;
  subAppearances: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  recentMatches: PlayerMatchHistoryItem[];
  sourceId?: number | string;
  idSource?: PlayerIdSource;
}

interface PlayerSummaryRow {
  player_id: number | string;
  name: string;
  team_name?: string | null;
  jersey_number?: number | string | null;
  position_code?: string | null;
  nationality?: string | null;
  age?: number | null;
  height?: string | null;
  photo_url?: string | null;
  starts?: number | null;
  sub_appearances?: number | null;
  goals?: number | null;
  assists?: number | null;
  yellow_cards?: number | null;
  red_cards?: number | null;
}

interface PlayerMatchStatRow {
  event_id: number | string;
  is_starter?: boolean | null;
  goals?: number | null;
  assists?: number | null;
  yellow_cards?: number | null;
  red_cards?: number | null;
}

const isSubRole = (raw?: string): boolean => {
  const s = (raw || '').trim().toUpperCase();
  return !s || s === 'SUB' || s === 'SUBSTITUTE' || s === 'BENCH';
};

const fetchWithTimeout = async (
  url: string,
  options?: RequestInit,
  timeoutMs = 4000
): Promise<Response> => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(id);
  }
};

async function queryPlayerRecords(
  relation: 'player_season_summary_view' | 'players',
  trimmedName: string,
  normTargetName: string
): Promise<PlayerSummaryRow[] | null> {
  const exactRes = await fetchWithTimeout(
    `${SUPABASE_URL}/rest/v1/${relation}?name=ilike.${encodeURIComponent(trimmedName)}&select=*&limit=10`,
    { headers: SUPABASE_HEADERS }
  );

  if (!exactRes.ok) {
    return null;
  }

  const exactRows: PlayerSummaryRow[] = (await exactRes.json()) || [];
  if (exactRows.length > 0 || !normTargetName) {
    return exactRows;
  }

  const tokens = trimmedName.split(/\s+/).filter((t) => t.length >= 3);
  const searchToken = tokens[tokens.length - 1] || trimmedName;
  const fuzzyRes = await fetchWithTimeout(
    `${SUPABASE_URL}/rest/v1/${relation}?name=ilike.${encodeURIComponent(`%${searchToken}%`)}&select=*&limit=30`,
    { headers: SUPABASE_HEADERS }
  );

  if (!fuzzyRes.ok) {
    return [];
  }

  const fuzzyRows: PlayerSummaryRow[] = (await fuzzyRes.json()) || [];
  return fuzzyRows.filter((r) => isSamePlayerName(r?.name, trimmedName));
}

function buildRecentMatches(
  statRows: PlayerMatchStatRow[],
  seasonMatches: Match[],
  teamName: string,
  resolvedTeamName: string
): PlayerMatchHistoryItem[] {
  const matchByEventId = new Map(seasonMatches.map((m) => [String(m.event_id), m]));
  const itemsWithTime: Array<PlayerMatchHistoryItem & { timestamp: number }> = [];

  for (const st of statRows) {
    const m = matchByEventId.get(String(st.event_id));
    if (!m) continue;

    const isHome =
      isSameClubName(m.home_team, teamName) ||
      (!isSameClubName(m.away_team, teamName) && isSameClubName(m.home_team, resolvedTeamName));
    const parsedTime = m.match_time ? new Date(m.match_time).getTime() : 0;

    itemsWithTime.push({
      eventId: m.event_id,
      opponent: isHome ? `vs ${m.away_team}` : `@ ${m.home_team}`,
      score: `${m.home_score ?? 0} - ${m.away_score ?? 0}`,
      role: st.is_starter ? 'Đá chính' : 'Dự bị',
      goals: Number(st.goals) || 0,
      assists: Number(st.assists) || 0,
      timestamp: Number.isNaN(parsedTime) ? 0 : parsedTime,
    });
  }

  return itemsWithTime
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 10)
    .map(({ timestamp: _timestamp, ...item }) => item);
}

async function aggregateFromClubLineupsAndEvents(
  playerName: string,
  teamName: string,
  seasonMatches: Match[],
  fallbackNumber: number,
  fallbackPos: PlayerPositionCode,
  preserveOfficialPos: boolean
) {
  const clubFinished = seasonMatches
    .filter(
      (m) =>
        m.status === 'FINISHED' &&
        (isSameClubName(m.home_team, teamName) || isSameClubName(m.away_team, teamName))
    )
    .sort((a, b) => {
      const ta = a.match_time ? new Date(a.match_time).getTime() : 0;
      const tb = b.match_time ? new Date(b.match_time).getTime() : 0;
      return tb - ta;
    })
    .slice(0, 38);

  const eventIds = clubFinished.map((m) => String(m.event_id).trim()).filter(Boolean);
  if (eventIds.length === 0) return null;

  const idList = eventIds.join(',');
  const [lRes, eRes] = await Promise.all([
    fetchWithTimeout(`${SUPABASE_URL}/rest/v1/match_lineups?event_id=in.(${idList})&select=event_id,lineups`, {
      headers: SUPABASE_HEADERS,
    }),
    fetchWithTimeout(`${SUPABASE_URL}/rest/v1/match_events?event_id=in.(${idList})&select=event_id,events`, {
      headers: SUPABASE_HEADERS,
    }),
  ]);

  if (!lRes.ok) return null;
  const lineupRows: Array<{ event_id: string | number; lineups?: TeamLineup[] }> =
    (await lRes.json()) || [];
  const eventRows: Array<{ event_id: string | number; events?: MatchEventItem[] }> = eRes.ok
    ? (await eRes.json()) || []
    : [];

  const eventsByMatch = new Map<string, MatchEventItem[]>();
  for (const er of eventRows) {
    if (Array.isArray(er.events)) {
      eventsByMatch.set(String(er.event_id), er.events);
    }
  }

  let starts = 0;
  let subAppearances = 0;
  let goals = 0;
  let assists = 0;
  let yellowCards = 0;
  let redCards = 0;
  let detectedNumber = fallbackNumber;
  const startPosCounts = new Map<PlayerPositionCode, number>();
  const statRows: PlayerMatchStatRow[] = [];

  for (const lr of lineupRows) {
    const teamLineup = lr.lineups?.find((l) => isSameClubName(l.team?.name, teamName));
    if (!teamLineup) continue;

    const starter = (teamLineup.startXI || []).find((x) =>
      isSamePlayerName(x.player?.name, playerName)
    );
    const sub = !starter
      ? (teamLineup.substitutes || []).find((x) => isSamePlayerName(x.player?.name, playerName))
      : undefined;

    if (!starter && !sub) continue;

    const pObj = (starter || sub)!.player;
    if (!detectedNumber && pObj.number) detectedNumber = pObj.number;

    const isStarter = Boolean(starter);
    if (isStarter) {
      starts++;
      if (!isSubRole(pObj.pos)) {
        const code = normalizePositionCode(pObj.pos);
        startPosCounts.set(code, (startPosCounts.get(code) || 0) + 1);
      }
    } else {
      subAppearances++;
    }

    let matchGoals = 0;
    let matchAssists = 0;
    const matchEvents = eventsByMatch.get(String(lr.event_id)) || [];

    for (const ev of matchEvents) {
      if (ev.team?.name && !isSameClubName(ev.team.name, teamName)) continue;
      if (ev.type === 'Goal' && !String(ev.detail || '').toLowerCase().includes('own')) {
        if (isSamePlayerName(ev.player?.name, playerName)) {
          matchGoals++;
          goals++;
        }
        if (ev.assist?.name && isSamePlayerName(ev.assist.name, playerName)) {
          matchAssists++;
          assists++;
        }
      } else if (ev.type === 'Card' && isSamePlayerName(ev.player?.name, playerName)) {
        if (String(ev.detail || '').toLowerCase().includes('red')) redCards++;
        else yellowCards++;
      }
    }

    statRows.push({
      event_id: lr.event_id,
      is_starter: isStarter,
      goals: matchGoals,
      assists: matchAssists,
    });
  }

  if (starts + subAppearances === 0) return null;

  let detectedPos = fallbackPos;
  if (!preserveOfficialPos && startPosCounts.size > 0) {
    let maxCount = 0;
    startPosCounts.forEach((count, code) => {
      if (count > maxCount) {
        maxCount = count;
        detectedPos = code;
      }
    });
  }

  return {
    number: detectedNumber,
    pos: detectedPos,
    starts,
    subAppearances,
    goals,
    assists,
    yellowCards,
    redCards,
    recentMatches: buildRecentMatches(statRows, seasonMatches, teamName, teamName),
  };
}

export const fetchPlayerProfileSummary = async (
  playerName: string,
  teamName: string,
  allMatches: Match[],
  fallbackNumber = 0,
  fallbackPos: PlayerPositionCode = 'CM',
  playerId?: number | string,
  idSource?: PlayerIdSource,
  extraMeta?: {
    photoUrl?: string;
    nationality?: string;
    age?: number;
    height?: string;
    teamLogoUrl?: string;
    dateOfBirth?: string;
    preferredFoot?: string;
    marketValue?: MarketValueInfo;
  }
): Promise<PlayerProfileSummary> => {
  let detectedNumber = fallbackNumber;
  let detectedPos = fallbackPos;
  let hasOfficialPos = false;
  let fullName: string | undefined = undefined;
  let nationality: string | undefined = extraMeta?.nationality;
  let dateOfBirth: string | undefined = extraMeta?.dateOfBirth;
  let age: number | undefined = extraMeta?.age;
  let height: string | undefined = extraMeta?.height;
  let preferredFoot: string | undefined = extraMeta?.preferredFoot;
  let marketValue: MarketValueInfo | undefined = extraMeta?.marketValue;
  let photoUrl: string | undefined = extraMeta?.photoUrl;
  let teamLogoUrl: string | undefined = extraMeta?.teamLogoUrl;
  let resolvedTeamName = teamName;
  let resolvedPlayerId: number | null =
    playerId != null && !isNaN(Number(playerId)) ? Number(playerId) : null;

  let starts = 0;
  let subAppearances = 0;
  let goals = 0;
  let assists = 0;
  let yellowCards = 0;
  let redCards = 0;
  let recentMatches: PlayerMatchHistoryItem[] = [];

  // Tự động tìm logo CLB từ danh sách trận đấu nếu chưa có
  if (!teamLogoUrl) {
    const matchWithLogo = allMatches.find(
      (m) =>
        (isSameClubName(m.home_team, teamName) && m.home_icon) ||
        (isSameClubName(m.away_team, teamName) && m.away_icon)
    );
    if (matchWithLogo) {
      teamLogoUrl = isSameClubName(matchWithLogo.home_team, teamName)
        ? matchWithLogo.home_icon || undefined
        : matchWithLogo.away_icon || undefined;
    }
  }

  try {
    const trimmedName = playerName.trim();
    const normTargetName = normalizeSearchText(trimmedName);
    const seasonMatches = await getFullSeasonMatches(allMatches);

    // 1. Nếu nguồn là FOOTBALL_DATA và có playerId
    if (idSource === 'FOOTBALL_DATA' && resolvedPlayerId) {
      try {
        const fdRes = await fetchWithTimeout(
          `https://api.football-data.org/v4/persons/${resolvedPlayerId}`,
          { headers: { 'X-Auth-Token': FOOTBALL_DATA_API_KEY } }
        );
        if (fdRes.ok) {
          const pData = await fdRes.json();
          if (pData) {
            fullName = pData.name || fullName;
            if (pData.dateOfBirth) dateOfBirth = pData.dateOfBirth;
            if (pData.nationality) nationality = pData.nationality;
            if (pData.shirtNumber) detectedNumber = Number(pData.shirtNumber) || detectedNumber;
            if (pData.position || pData.section) {
              detectedPos = normalizePositionCode(pData.position || pData.section);
              hasOfficialPos = true;
            }
            if (pData.currentTeam) {
              resolvedTeamName =
                pData.currentTeam.shortName || pData.currentTeam.name || resolvedTeamName;
              if (pData.currentTeam.crest) {
                teamLogoUrl = pData.currentTeam.crest;
              }
            }
          }
        }
      } catch {
        // Tiếp tục tra cứu Supabase nếu gọi API Football-Data thất bại
      }
    }

    // 2. Tra cứu bằng ESPN ID trực tiếp trên Supabase nếu idSource là ESPN
    let matchedPlayerRow: PlayerSummaryRow | null = null;
    if (idSource === 'ESPN' && resolvedPlayerId) {
      const pRes = await fetchWithTimeout(
        `${SUPABASE_URL}/rest/v1/players?player_id=eq.${resolvedPlayerId}&select=*&limit=1`,
        { headers: SUPABASE_HEADERS }
      );
      if (pRes.ok) {
        const rows: PlayerSummaryRow[] = await pRes.json();
        if (rows.length > 0) {
          matchedPlayerRow = rows[0];
        }
      }
    }

    // 3. Nếu chưa tìm được qua ID, tra cứu theo tên và đối chiếu CLB
    if (!matchedPlayerRow && trimmedName) {
      let rows = await queryPlayerRecords(
        'player_season_summary_view',
        trimmedName,
        normTargetName
      );

      if (rows === null) {
        rows = (await queryPlayerRecords('players', trimmedName, normTargetName)) || [];
      }

      if (rows.length > 0) {
        matchedPlayerRow =
          rows.find((r) => isSameClubName(r.team_name ?? undefined, teamName)) ||
          rows.find((r) => isSameClubName(r.team_name ?? undefined, resolvedTeamName)) ||
          (rows.length === 1 ? rows[0] : null);
      }
    }

    // Ánh xạ dữ liệu từ hàng cầu thủ tìm được trong DB
    if (matchedPlayerRow) {
      const p = matchedPlayerRow;
      resolvedPlayerId = Number(p.player_id) || resolvedPlayerId;
      resolvedTeamName = p.team_name || resolvedTeamName;
      detectedNumber = Number(p.jersey_number) || detectedNumber;
      if (p.position_code) {
        detectedPos = normalizePositionCode(p.position_code);
        hasOfficialPos = true;
      }
      if (!nationality && p.nationality) nationality = p.nationality;
      if (age == null && p.age != null) age = p.age;
      if (!height && p.height) height = p.height;
      if (!photoUrl && p.photo_url) photoUrl = p.photo_url;

      starts = Number(p.starts) || 0;
      subAppearances = Number(p.sub_appearances) || 0;
      goals = Number(p.goals) || 0;
      assists = Number(p.assists) || 0;
      yellowCards = Number(p.yellow_cards) || 0;
      redCards = Number(p.red_cards) || 0;

      // Lấy lịch sử trận đấu thực tế từ player_match_stats
      if (resolvedPlayerId) {
        const statsUrl = `${SUPABASE_URL}/rest/v1/player_match_stats?player_id=eq.${resolvedPlayerId}&select=event_id,is_starter,goals,assists,yellow_cards,red_cards&order=event_id.desc&limit=25`;
        const sRes = await fetchWithTimeout(statsUrl, { headers: SUPABASE_HEADERS });
        if (sRes.ok) {
          const statRows: PlayerMatchStatRow[] = (await sRes.json()) || [];
          if (statRows.length > 0 && starts + subAppearances === 0) {
            starts = 0;
            subAppearances = 0;
            goals = 0;
            assists = 0;
            yellowCards = 0;
            redCards = 0;
            for (const st of statRows) {
              st.is_starter ? starts++ : subAppearances++;
              goals += Number(st.goals) || 0;
              assists += Number(st.assists) || 0;
              yellowCards += Number(st.yellow_cards) || 0;
              redCards += Number(st.red_cards) || 0;
            }
          }
          recentMatches = buildRecentMatches(
            statRows,
            seasonMatches,
            teamName,
            resolvedTeamName
          );
        }
      }
    }

    // 4. Dự phòng qua danh sách trận đấu và đội hình nếu DB chưa có chỉ số
    if (starts + subAppearances === 0 && trimmedName) {
      const lineupFallback = await aggregateFromClubLineupsAndEvents(
        trimmedName,
        resolvedTeamName,
        seasonMatches,
        detectedNumber,
        detectedPos,
        hasOfficialPos
      );
      if (lineupFallback) {
        detectedNumber = lineupFallback.number;
        detectedPos = lineupFallback.pos;
        starts = lineupFallback.starts;
        subAppearances = lineupFallback.subAppearances;
        goals = lineupFallback.goals;
        assists = lineupFallback.assists;
        yellowCards = lineupFallback.yellowCards;
        redCards = lineupFallback.redCards;
        recentMatches = lineupFallback.recentMatches;
      }
    }
  } catch {
    // Giữ giá trị mặc định nếu có ngoại lệ mạng
  }

  return {
    name: playerName,
    fullName: fullName || playerName,
    number: detectedNumber,
    pos: detectedPos,
    teamName: resolvedTeamName,
    teamLogoUrl,
    nationality,
    dateOfBirth,
    age,
    height,
    preferredFoot,
    marketValue,
    photoUrl,
    starts,
    subAppearances,
    goals,
    assists,
    yellowCards,
    redCards,
    recentMatches,
    sourceId: resolvedPlayerId || undefined,
    idSource,
  };
};