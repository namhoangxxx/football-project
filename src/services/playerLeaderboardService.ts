import { FOOTBALL_DATA_API_KEY, SUPABASE_HEADERS, SUPABASE_URL } from '../config/supabase';
import { LEAGUE_FILTERS } from '../constants/leagues';

export type PlayerSortMode = 'GOALS' | 'ASSISTS' | 'RATIO';

export interface PlayerLeaderboardEntry {
  id: number;
  name: string;
  teamId?: number;
  teamName: string;
  teamCrest?: string;
  position?: string;
  number?: number;
  goals: number;
  assists: number | null;
  playedMatches: number | null;
  goalsPerMatch: number | null;
}

export interface PlayerLeaderboardResult {
  leagueCode: string;
  leagueName: string;
  seasonLabel: string;
  source: 'FOOTBALL_DATA' | 'SUPABASE_AGGREGATED';
  sourceNotice?: string;
  entries: PlayerLeaderboardEntry[];
  error?: string;
  isPermissionError?: boolean;
}

export const PLAYER_LEAGUES = [
  { id: 'PL', name: 'Premier League' },
  { id: 'PD', name: 'La Liga' },
  { id: 'SA', name: 'Serie A' },
  { id: 'BL1', name: 'Bundesliga' },
  { id: 'FL1', name: 'Ligue 1' },
  { id: 'CL', name: 'Champions League' },
  { id: 'EL', name: 'Europa League' },
  { id: 'ECL', name: 'Conference League' },
];

const CACHE_TTL_MS = 5 * 60 * 1000;
const leaderboardCache: Record<
  string,
  { result: PlayerLeaderboardResult; updatedAt: number }
> = {};
const inflightRequests: Record<string, Promise<PlayerLeaderboardResult> | undefined> = {};

/**
 * Tính tỷ lệ Bàn/trận = số bàn thắng / số trận cầu thủ thực sự ra sân
 * Trả về null nếu thiếu số trận hoặc số trận <= 0
 */
export const calculateGoalsPerMatch = (
  goals: number,
  playedMatches?: number | null
): number | null => {
  if (
    playedMatches == null ||
    typeof playedMatches !== 'number' ||
    isNaN(playedMatches) ||
    playedMatches <= 0
  ) {
    return null;
  }
  return Number((goals / playedMatches).toFixed(2));
};

/**
 * Sắp xếp danh sách cầu thủ theo tiêu chí được chọn với quy tắc tie-break chặt chẽ:
 * - Bàn thắng: giảm dần -> kiến tạo giảm dần -> tên A-Z
 * - Kiến tạo: giảm dần -> bàn thắng giảm dần -> tên A-Z
 * - Bàn/trận: tỷ lệ giảm dần -> bàn thắng giảm dần -> kiến tạo giảm dần -> tên A-Z (cầu thủ thiếu tỷ lệ xuống cuối)
 */
export const sortPlayerLeaderboard = (
  entries: PlayerLeaderboardEntry[],
  mode: PlayerSortMode
): PlayerLeaderboardEntry[] => {
  const sorted = [...entries];

  sorted.sort((a, b) => {
    if (mode === 'GOALS') {
      if (b.goals !== a.goals) return b.goals - a.goals;
      const bAssists = b.assists ?? 0;
      const aAssists = a.assists ?? 0;
      if (bAssists !== aAssists) return bAssists - aAssists;
      return (a.name || '').localeCompare(b.name || '');
    }

    if (mode === 'ASSISTS') {
      const aHasAssist = a.assists != null;
      const bHasAssist = b.assists != null;
      if (aHasAssist && !bHasAssist) return -1;
      if (!aHasAssist && bHasAssist) return 1;

      const aAssists = a.assists ?? 0;
      const bAssists = b.assists ?? 0;
      if (bAssists !== aAssists) return bAssists - aAssists;

      // Tie-break: ưu tiên người có nhiều bàn thắng hơn
      if (b.goals !== a.goals) return b.goals - a.goals;
      return (a.name || '').localeCompare(b.name || '');
    }

    if (mode === 'RATIO') {
      const aHasRatio = a.goalsPerMatch != null;
      const bHasRatio = b.goalsPerMatch != null;

      // Không tự ước tính tỷ lệ và không gán thứ hạng tỷ lệ cho người thiếu mẫu số
      if (aHasRatio && !bHasRatio) return -1;
      if (!aHasRatio && bHasRatio) return 1;
      if (!aHasRatio && !bHasRatio) {
        if (b.goals !== a.goals) return b.goals - a.goals;
        return (a.name || '').localeCompare(b.name || '');
      }

      const diff = (b.goalsPerMatch as number) - (a.goalsPerMatch as number);
      if (Math.abs(diff) > 0.0001) return diff;

      if (b.goals !== a.goals) return b.goals - a.goals;
      const bAssists = b.assists ?? 0;
      const aAssists = a.assists ?? 0;
      if (bAssists !== aAssists) return bAssists - aAssists;
      return (a.name || '').localeCompare(b.name || '');
    }

    return 0;
  });

  return sorted;
};

/**
 * Lấy dữ liệu dự phòng từ Supabase bằng cách liên kết player_match_stats với matches theo giải đấu
 */
const fetchSupabaseFallback = async (
  leagueCode: string,
  leagueName: string
): Promise<PlayerLeaderboardResult> => {
  try {
    const filter = LEAGUE_FILTERS.find((f) => f.key === leagueCode);
    if (!filter || filter.keywords.length === 0) {
      return {
        leagueCode,
        leagueName,
        seasonLabel: 'Mùa giải hiện tại',
        source: 'SUPABASE_AGGREGATED',
        entries: [],
        error: `Chưa có dữ liệu thống kê đồng bộ cho giải ${leagueName}.`,
      };
    }

    const kwConditions = filter.keywords
      .map((kw) => `league.ilike.*${encodeURIComponent(kw)}*`)
      .join(',');

    // 1. Lấy danh sách event_id thuộc giải đấu này
    const matchRes = await fetch(
      `${SUPABASE_URL}/rest/v1/matches?or=(${kwConditions})&status=eq.FINISHED&select=event_id,league,match_time&limit=400`,
      { headers: SUPABASE_HEADERS }
    );

    if (!matchRes.ok) {
      return {
        leagueCode,
        leagueName,
        seasonLabel: 'Mùa giải hiện tại',
        source: 'SUPABASE_AGGREGATED',
        entries: [],
        error: 'Không thể tải dữ liệu trận đấu từ máy chủ.',
      };
    }

    const matchRows: Array<{ event_id: string; league?: string; match_time?: string }> =
      await matchRes.json();

    if (!Array.isArray(matchRows) || matchRows.length === 0) {
      return {
        leagueCode,
        leagueName,
        seasonLabel: 'Mùa giải hiện tại',
        source: 'SUPABASE_AGGREGATED',
        entries: [],
        sourceNotice: 'Chưa có trận đấu nào được đồng bộ trên hệ thống cho giải này.',
      };
    }

    const eventIds = matchRows.map((m) => String(m.event_id)).filter(Boolean);

    // Xác định mùa giải từ thời điểm trận đấu
    let minYear = 9999;
    let maxYear = 0;
    matchRows.forEach((m) => {
      if (m.match_time) {
        const y = new Date(m.match_time).getFullYear();
        if (y > 2000 && y < 2100) {
          if (y < minYear) minYear = y;
          if (y > maxYear) maxYear = y;
        }
      }
    });
    const seasonLabel =
      maxYear > 0
        ? minYear === maxYear
          ? `Mùa giải ${minYear}`
          : `Mùa giải ${minYear}/${maxYear}`
        : 'Mùa giải hiện tại';

    // 2. Lấy thống kê cầu thủ theo từng trận của giải đấu
    const statsRes = await fetch(
      `${SUPABASE_URL}/rest/v1/player_match_stats?event_id=in.(${eventIds.join(',')})&select=event_id,player_id,goals,assists,is_starter,minutes_played`,
      { headers: SUPABASE_HEADERS }
    );

    if (!statsRes.ok) {
      return {
        leagueCode,
        leagueName,
        seasonLabel,
        source: 'SUPABASE_AGGREGATED',
        entries: [],
        error: 'Không thể kết nối dữ liệu thống kê cầu thủ.',
      };
    }

    const statsRows: Array<{
      event_id: string;
      player_id: number;
      goals?: number;
      assists?: number;
      is_starter?: boolean;
      minutes_played?: number;
    }> = await statsRes.json();

    if (!Array.isArray(statsRows) || statsRows.length === 0) {
      return {
        leagueCode,
        leagueName,
        seasonLabel,
        source: 'SUPABASE_AGGREGATED',
        entries: [],
        sourceNotice: 'Số liệu được tổng hợp từ các trận đấu đã đồng bộ trên hệ thống.',
      };
    }

    // 3. Gom nhóm theo cầu thủ
    const aggMap = new Map<
      number,
      {
        goals: number;
        assists: number;
        playedMatches: number;
      }
    >();

    statsRows.forEach((st) => {
      const pid = Number(st.player_id);
      if (!pid) return;

      const g = Number(st.goals) || 0;
      const a = Number(st.assists) || 0;
      const mins = Number(st.minutes_played) || 0;
      const played = st.is_starter || mins > 0 || g > 0 || a > 0 ? 1 : 0;

      if (!aggMap.has(pid)) {
        aggMap.set(pid, { goals: g, assists: a, playedMatches: played });
      } else {
        const item = aggMap.get(pid)!;
        item.goals += g;
        item.assists += a;
        item.playedMatches += played;
      }
    });

    const relevantPids = Array.from(aggMap.keys()).filter((pid) => {
      const item = aggMap.get(pid)!;
      return item.goals > 0 || item.assists > 0;
    });

    if (relevantPids.length === 0) {
      return {
        leagueCode,
        leagueName,
        seasonLabel,
        source: 'SUPABASE_AGGREGATED',
        entries: [],
        sourceNotice: 'Số liệu được tổng hợp từ các trận đấu đã đồng bộ trên hệ thống.',
      };
    }

    // 4. Lấy thông tin tên và CLB từ bảng players
    const playersRes = await fetch(
      `${SUPABASE_URL}/rest/v1/players?player_id=in.(${relevantPids.slice(0, 200).join(',')})&select=player_id,name,team_name,jersey_number,position_code`,
      { headers: SUPABASE_HEADERS }
    );

    const playerMetaMap = new Map<number, { name: string; teamName: string; number?: number; pos?: string }>();
    if (playersRes.ok) {
      const pRows = await playersRes.json();
      if (Array.isArray(pRows)) {
        pRows.forEach((p: any) => {
          playerMetaMap.set(Number(p.player_id), {
            name: p.name || 'Cầu thủ',
            teamName: p.team_name || 'CLB',
            number: p.jersey_number ? Number(p.jersey_number) : undefined,
            pos: p.position_code || undefined,
          });
        });
      }
    }

    const entries: PlayerLeaderboardEntry[] = relevantPids.map((pid) => {
      const agg = aggMap.get(pid)!;
      const meta = playerMetaMap.get(pid) || { name: `Cầu thủ #${pid}`, teamName: 'CLB' };
      const goalsPerMatch = calculateGoalsPerMatch(agg.goals, agg.playedMatches);

      return {
        id: pid,
        name: meta.name,
        teamName: meta.teamName,
        number: meta.number,
        position: meta.pos,
        goals: agg.goals,
        assists: agg.assists,
        playedMatches: agg.playedMatches,
        goalsPerMatch,
      };
    });

    return {
      leagueCode,
      leagueName,
      seasonLabel,
      source: 'SUPABASE_AGGREGATED',
      sourceNotice: 'Số liệu được tổng hợp từ các trận đấu đã đồng bộ trên hệ thống.',
      entries: sortPlayerLeaderboard(entries, 'GOALS'),
    };
  } catch (err: any) {
    return {
      leagueCode,
      leagueName,
      seasonLabel: 'Mùa giải hiện tại',
      source: 'SUPABASE_AGGREGATED',
      entries: [],
      error: `Lỗi kết nối dữ liệu: ${err.message || String(err)}`,
    };
  }
};

/**
 * Lấy danh sách thống kê cầu thủ theo giải đấu:
 * - Ưu tiên gọi API football-data.org v4 scorers
 * - Tự động dự phòng sang Supabase nếu API bị hạn chế (403) hoặc lỗi
 */
export const fetchPlayerLeaderboard = async (
  leagueCode: string,
  forceRefresh = false
): Promise<PlayerLeaderboardResult> => {
  const cached = leaderboardCache[leagueCode];
  if (!forceRefresh && cached && Date.now() - cached.updatedAt < CACHE_TTL_MS) {
    return cached.result;
  }

  if (inflightRequests[leagueCode]) {
    return inflightRequests[leagueCode]!;
  }

  const leagueObj = PLAYER_LEAGUES.find((l) => l.id === leagueCode) || {
    id: leagueCode,
    name: leagueCode,
  };

  const request = (async (): Promise<PlayerLeaderboardResult> => {
    try {
      const response = await fetch(
        `https://api.football-data.org/v4/competitions/${leagueCode}/scorers?limit=100`,
        { headers: { 'X-Auth-Token': FOOTBALL_DATA_API_KEY } }
      );

      if (response.status === 403) {
        // Gói miễn phí của football-data.org có thể bị giới hạn ở một số giải đấu (EL, ECL)
        // Kích hoạt giải pháp dữ liệu dự phòng từ Supabase
        const fallback = await fetchSupabaseFallback(leagueCode, leagueObj.name);
        if (fallback.entries.length > 0) {
          leaderboardCache[leagueCode] = { result: fallback, updatedAt: Date.now() };
          return fallback;
        }

        const permErrorResult: PlayerLeaderboardResult = {
          leagueCode,
          leagueName: leagueObj.name,
          seasonLabel: 'Mùa giải 2024/2025',
          source: 'FOOTBALL_DATA',
          isPermissionError: true,
          error: `Giải đấu ${leagueObj.name} yêu cầu quyền truy cập API trả phí (HTTP 403 Forbidden).`,
          entries: [],
        };
        return permErrorResult;
      }

      if (!response.ok) {
        // Lỗi HTTP khác -> Thử Supabase fallback
        const fallback = await fetchSupabaseFallback(leagueCode, leagueObj.name);
        if (fallback.entries.length > 0) {
          leaderboardCache[leagueCode] = { result: fallback, updatedAt: Date.now() };
          return fallback;
        }

        return {
          leagueCode,
          leagueName: leagueObj.name,
          seasonLabel: 'Mùa giải hiện tại',
          source: 'FOOTBALL_DATA',
          entries: cached?.result.entries || [],
          error: `Lỗi kết nối máy chủ API (${response.status}).`,
        };
      }

      const data = await response.json();
      const rawScorers = Array.isArray(data?.scorers) ? data.scorers : [];

      let seasonLabel = 'Mùa giải 2024/2025';
      if (data?.season) {
        const s = data.season;
        const startY = s.startDate ? s.startDate.slice(0, 4) : '';
        const endY = s.endDate ? s.endDate.slice(0, 4) : '';
        if (startY && endY) {
          seasonLabel = startY === endY ? `Mùa giải ${startY}` : `Mùa giải ${startY}/${endY}`;
        }
      }

      const entries: PlayerLeaderboardEntry[] = rawScorers.map((item: any) => {
        const p = item.player || {};
        const t = item.team || {};
        const goals = Number(item.goals) || 0;
        const assists = item.assists != null ? Number(item.assists) : null;
        const playedMatches =
          item.playedMatches != null ? Number(item.playedMatches) : null;
        const goalsPerMatch = calculateGoalsPerMatch(goals, playedMatches);

        return {
          id: Number(p.id) || 0,
          name: p.name || 'Cầu thủ',
          teamId: t.id ? Number(t.id) : undefined,
          teamName: t.shortName || t.name || 'CLB',
          teamCrest: t.crest || undefined,
          position: p.position || undefined,
          number: p.shirtNumber ? Number(p.shirtNumber) : undefined,
          goals,
          assists,
          playedMatches,
          goalsPerMatch,
        };
      });

      const result: PlayerLeaderboardResult = {
        leagueCode,
        leagueName: data?.competition?.name || leagueObj.name,
        seasonLabel,
        source: 'FOOTBALL_DATA',
        sourceNotice: `Dữ liệu chính thức từ Football-Data.org (Top ${entries.length} cầu thủ)`,
        entries: sortPlayerLeaderboard(entries, 'GOALS'),
      };

      if (entries.length > 0) {
        leaderboardCache[leagueCode] = { result, updatedAt: Date.now() };
      }
      return result;
    } catch (error: any) {
      console.error('Lỗi fetchPlayerLeaderboard:', error);
      const fallback = await fetchSupabaseFallback(leagueCode, leagueObj.name);
      if (fallback.entries.length > 0) {
        leaderboardCache[leagueCode] = { result: fallback, updatedAt: Date.now() };
        return fallback;
      }

      return {
        leagueCode,
        leagueName: leagueObj.name,
        seasonLabel: 'Mùa giải hiện tại',
        source: 'FOOTBALL_DATA',
        entries: cached?.result.entries || [],
        error: 'Lỗi kết nối mạng, vui lòng kiểm tra kết nối internet và thử lại.',
      };
    } finally {
      delete inflightRequests[leagueCode];
    }
  })();

  inflightRequests[leagueCode] = request;
  return request;
};
