import { Match } from '../types/football';
import { MatchEventItem, TeamLineup } from '../types/matchDetail';
import { MatchTeamIdentities, TeamSide } from '../types/tactical';
import { resolveEventSide } from './tactical/tacticalHelpers';

export type HighlightItemType =
  | 'GOAL'
  | 'YELLOW_CARD'
  | 'RED_CARD'
  | 'SECOND_YELLOW_CARD';

export interface GroupedGoalHighlight {
  id: string;
  type: 'GOAL';
  playerName: string;
  playerId: number;
  teamSide: TeamSide;
  firstElapsed: number;
  firstExtra?: number | null;
  minutesDisplay: string;
  isOwnGoalOnly?: boolean;
}

export interface CardHighlight {
  id: string;
  type: 'YELLOW_CARD' | 'RED_CARD' | 'SECOND_YELLOW_CARD';
  playerName: string;
  playerId: number;
  teamSide: TeamSide;
  elapsed: number;
  extra?: number | null;
  minuteDisplay: string;
}

export type HighlightItem = GroupedGoalHighlight | CardHighlight;

export interface HighlightsByTeam {
  home: HighlightItem[];
  away: HighlightItem[];
  hasHighlights: boolean;
}

/**
 * Định dạng thời gian thi đấu: ví dụ 23', 45+2', 90+5'
 */
export const formatEventMinute = (time?: {
  elapsed?: number | null;
  extra?: number | null;
}): string => {
  const elapsed = Number(time?.elapsed) || 0;
  const extra =
    time?.extra != null && Number(time.extra) > 0 ? Number(time.extra) : null;
  return extra ? `${elapsed}+${extra}'` : `${elapsed}'`;
};

/**
 * So sánh thời gian thực tế giữa hai mốc (elapsed rồi đến extra), không sắp xếp theo chuỗi
 */
export const compareTime = (
  aElapsed: number,
  aExtra: number | null | undefined,
  bElapsed: number,
  bExtra: number | null | undefined
): number => {
  if (aElapsed !== bElapsed) {
    return aElapsed - bElapsed;
  }
  const extraA = Number(aExtra) || 0;
  const extraB = Number(bExtra) || 0;
  return extraA - extraB;
};

/**
 * Kiểm tra xem sự kiện có phải là bàn bị hủy hoặc phạt đền hỏng không
 */
export const isDisallowedOrMissed = (
  type?: string,
  detail?: string
): boolean => {
  const d = String(detail || '').trim().toLowerCase();
  const t = String(type || '').trim().toLowerCase();

  // Phạt đền hỏng / bị cản phá
  if (
    d.includes('missed') ||
    d.includes('saved') ||
    d.includes('hỏng') ||
    d.includes('trượt') ||
    d.includes('không vào')
  ) {
    return true;
  }

  // Bàn thắng bị hủy / VAR từ chối
  if (
    d.includes('disallowed') ||
    d.includes('cancelled') ||
    d.includes('canceled') ||
    d.includes('no goal') ||
    d.includes('bàn thắng bị hủy') ||
    d.includes('bị hủy') ||
    (t.includes('var') && (d.includes('goal') || d.includes('bàn')))
  ) {
    return true;
  }

  return false;
};

/**
 * Kiểm tra xem có phải sự kiện bàn thắng hợp lệ
 */
export const isGoalEvent = (ev: MatchEventItem): boolean => {
  if (isDisallowedOrMissed(ev.type, ev.detail)) {
    return false;
  }

  const t = String(ev.type || '').trim().toLowerCase();
  const d = String(ev.detail || '').trim().toLowerCase();

  if (t === 'goal') return true;
  if (
    d.includes('goal') ||
    d.includes('penalty - scored') ||
    d.includes('own goal') ||
    d.includes('phản lưới')
  ) {
    return true;
  }

  return false;
};

/**
 * Kiểm tra xem bàn thắng có phải là phạt đền (P)
 */
export const isPenaltyGoal = (ev: MatchEventItem): boolean => {
  const d = String(ev.detail || '').trim().toLowerCase();
  return (
    d.includes('penalty') &&
    !d.includes('missed') &&
    !d.includes('saved') &&
    !d.includes('own goal') &&
    !d.includes('phản lưới')
  );
};

/**
 * Kiểm tra xem bàn thắng có phải là phản lưới nhà (OG)
 */
export const isOwnGoal = (ev: MatchEventItem): boolean => {
  const d = String(ev.detail || '').trim().toLowerCase();
  return d.includes('own goal') || d.includes('phản lưới') || d.includes('(og)');
};

/**
 * Kiểm tra xem có phải sự kiện thẻ phạt
 */
export const isCardEvent = (ev: MatchEventItem): boolean => {
  const t = String(ev.type || '').trim().toLowerCase();
  const d = String(ev.detail || '').trim().toLowerCase();
  return t === 'card' || d.includes('card') || d.includes('thẻ');
};

/**
 * Phân loại loại thẻ: Vàng, Đỏ trực tiếp, hoặc Thẻ vàng thứ hai dẫn đến đỏ
 */
export const resolveCardType = (
  ev: MatchEventItem
): 'YELLOW_CARD' | 'RED_CARD' | 'SECOND_YELLOW_CARD' => {
  const d = String(ev.detail || '').trim().toLowerCase();

  if (
    d.includes('second yellow') ||
    d.includes('2nd yellow') ||
    d.includes('vàng thứ hai') ||
    d.includes('yellow card - second') ||
    d.includes('two yellow') ||
    d.includes('2 yellow')
  ) {
    return 'SECOND_YELLOW_CARD';
  }

  if (d.includes('red') || d.includes('thẻ đỏ') || d.includes('đỏ')) {
    return 'RED_CARD';
  }

  return 'YELLOW_CARD';
};

/**
 * Xác định đội được hưởng sự kiện:
 * - Bàn thắng thông thường & thẻ phạt: thuộc về đội của sự kiện.
 * - Phản lưới nhà: xác định đúng đội ĐƯỢC HƯỞNG bàn thắng (đội đối diện), nhưng vẫn giữ tên cầu thủ phản lưới.
 * - Không tự gán sự kiện không xác định được đội.
 */
export const resolveHighlightSide = (
  ev: MatchEventItem,
  identities: MatchTeamIdentities,
  lineups?: TeamLineup[]
): TeamSide | null => {
  const ownGoal = isOwnGoal(ev);

  // Thử kiểm tra qua danh sách đội hình nếu có để biết chính xác cầu thủ thuộc đội nào
  let playerSideFromLineups: TeamSide | null = null;
  if (lineups && lineups.length > 0 && (ev.player?.id || ev.player?.name)) {
    for (const lineup of lineups) {
      const lineupSide = resolveEventSide(lineup.team, identities);
      if (!lineupSide) continue;

      const pid = ev.player?.id ? Number(ev.player.id) : 0;
      const pname = String(ev.player?.name || '').trim().toLowerCase();

      const inStartXI = lineup.startXI?.some((p) => {
        if (pid > 0 && p.player?.id === pid) return true;
        if (pname && String(p.player?.name || '').trim().toLowerCase() === pname) {
          return true;
        }
        return false;
      });

      const inSubs = lineup.substitutes?.some((p) => {
        if (pid > 0 && p.player?.id === pid) return true;
        if (pname && String(p.player?.name || '').trim().toLowerCase() === pname) {
          return true;
        }
        return false;
      });

      if (inStartXI || inSubs) {
        playerSideFromLineups = lineupSide;
        break;
      }
    }
  }

  const rawSide = resolveEventSide(ev.team, identities);

  // Nếu là phản lưới nhà:
  // Đội được hưởng bàn thắng là đội đối diện với đội của cầu thủ phản lưới!
  if (ownGoal) {
    const committingSide = playerSideFromLineups || rawSide;
    if (!committingSide) {
      return null; // Không xác định được đội của cầu thủ -> không tự gán
    }
    return committingSide === 'HOME' ? 'AWAY' : 'HOME';
  }

  // Bàn thắng thông thường hoặc thẻ:
  if (rawSide) return rawSide;
  if (playerSideFromLineups) return playerSideFromLineups;

  return null; // Không tự đoán nếu không match được đội
};

interface RawGoalOccurrence {
  minuteStr: string;
  elapsed: number;
  extra?: number | null;
  isPenalty: boolean;
  isOwnGoal: boolean;
}

/**
 * Chuẩn hóa, phân loại và chia sự kiện nổi bật thành 2 cột cho đội nhà và đội khách.
 */
export const buildMatchHighlights = (
  events: MatchEventItem[],
  identities: MatchTeamIdentities | undefined,
  match: Match,
  lineups?: TeamLineup[]
): HighlightsByTeam => {
  if (!events || events.length === 0) {
    return { home: [], away: [], hasHighlights: false };
  }

  const effectiveIdentities: MatchTeamIdentities = identities || {
    home: { footballDataId: match.home_team_id, teamName: match.home_team },
    away: { footballDataId: match.away_team_id, teamName: match.away_team },
  };

  const homeGoalsByPlayer = new Map<
    string,
    {
      playerId: number;
      playerName: string;
      occurrences: RawGoalOccurrence[];
    }
  >();

  const awayGoalsByPlayer = new Map<
    string,
    {
      playerId: number;
      playerName: string;
      occurrences: RawGoalOccurrence[];
    }
  >();

  const homeCards: CardHighlight[] = [];
  const awayCards: CardHighlight[] = [];

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const side = resolveHighlightSide(ev, effectiveIdentities, lineups);
    if (!side) {
      // Không tự gán sự kiện nếu không xác định được đội
      continue;
    }

    const elapsed = Number(ev.time?.elapsed) || 0;
    const extra =
      ev.time?.extra != null && Number(ev.time.extra) > 0
        ? Number(ev.time.extra)
        : null;
    const minuteFormatted = formatEventMinute(ev.time);
    const playerName = String(ev.player?.name || '').trim() || 'Cầu thủ';
    const playerId = Number(ev.player?.id) || 0;

    // 1. Xử lý bàn thắng
    if (isGoalEvent(ev)) {
      const penalty = isPenaltyGoal(ev);
      const ownGoal = isOwnGoal(ev);

      let minuteSuffix = minuteFormatted;
      if (penalty) {
        minuteSuffix += ' (P)';
      } else if (ownGoal) {
        minuteSuffix += ' (OG)';
      }

      const occurrence: RawGoalOccurrence = {
        minuteStr: minuteSuffix,
        elapsed,
        extra,
        isPenalty: penalty,
        isOwnGoal: ownGoal,
      };

      const targetMap = side === 'HOME' ? homeGoalsByPlayer : awayGoalsByPlayer;
      const playerKey =
        playerId > 0 ? `id_${playerId}` : `name_${playerName.toLowerCase()}`;

      if (!targetMap.has(playerKey)) {
        targetMap.set(playerKey, {
          playerId,
          playerName,
          occurrences: [occurrence],
        });
      } else {
        targetMap.get(playerKey)!.occurrences.push(occurrence);
      }
      continue;
    }

    // 2. Xử lý thẻ vàng / thẻ đỏ
    if (isCardEvent(ev)) {
      const cardType = resolveCardType(ev);
      const cardItem: CardHighlight = {
        id: `card-${side}-${i}-${playerId}-${elapsed}`,
        type: cardType,
        playerName,
        playerId,
        teamSide: side,
        elapsed,
        extra,
        minuteDisplay: minuteFormatted,
      };

      if (side === 'HOME') {
        homeCards.push(cardItem);
      } else {
        awayCards.push(cardItem);
      }
    }
  }

  // Chuyển grouped goals thành HighlightItem
  const processGroupedGoals = (
    map: Map<
      string,
      {
        playerId: number;
        playerName: string;
        occurrences: RawGoalOccurrence[];
      }
    >,
    side: TeamSide
  ): GroupedGoalHighlight[] => {
    const list: GroupedGoalHighlight[] = [];

    map.forEach((data, key) => {
      // Sắp xếp các bàn thắng của cầu thủ theo thời gian thực tế
      data.occurrences.sort((a, b) =>
        compareTime(a.elapsed, a.extra, b.elapsed, b.extra)
      );

      const firstOccur = data.occurrences[0];
      const minutesDisplay = data.occurrences
        .map((o) => o.minuteStr)
        .join(', ');

      const isOwnGoalOnly = data.occurrences.every((o) => o.isOwnGoal);

      list.push({
        id: `goal-${side}-${key}`,
        type: 'GOAL',
        playerName: data.playerName,
        playerId: data.playerId,
        teamSide: side,
        firstElapsed: firstOccur.elapsed,
        firstExtra: firstOccur.extra,
        minutesDisplay,
        isOwnGoalOnly,
      });
    });

    return list;
  };

  const homeGoals = processGroupedGoals(homeGoalsByPlayer, 'HOME');
  const awayGoals = processGroupedGoals(awayGoalsByPlayer, 'AWAY');

  // Gộp bàn thắng và thẻ của từng đội rồi sắp xếp theo thời gian thực tế
  const sortTeamItems = (
    goals: GroupedGoalHighlight[],
    cards: CardHighlight[]
  ): HighlightItem[] => {
    const combined: HighlightItem[] = [...goals, ...cards];

    combined.sort((a, b) => {
      const aElapsed = a.type === 'GOAL' ? a.firstElapsed : a.elapsed;
      const aExtra = a.type === 'GOAL' ? a.firstExtra : a.extra;
      const bElapsed = b.type === 'GOAL' ? b.firstElapsed : b.elapsed;
      const bExtra = b.type === 'GOAL' ? b.firstExtra : b.extra;

      return compareTime(aElapsed, aExtra, bElapsed, bExtra);
    });

    return combined;
  };

  const homeHighlights = sortTeamItems(homeGoals, homeCards);
  const awayHighlights = sortTeamItems(awayGoals, awayCards);

  const hasHighlights = homeHighlights.length > 0 || awayHighlights.length > 0;

  return {
    home: homeHighlights,
    away: awayHighlights,
    hasHighlights,
  };
};
