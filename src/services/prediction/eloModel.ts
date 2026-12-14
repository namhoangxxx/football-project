import { isFinishedStatus } from '../../constants/matchStatus';
import { Match } from '../../types/football';
import { EloPoint } from '../../types/prediction';
import {
  extractClubSearchTerm,
  isSameClubName,
  normalizeSearchText,
} from '../../utils/textNormalize';

export const BASE_ELO = 1500;
export const HOME_ELO_ADVANTAGE = 55;

export function getClubKey(name: string): string {
  return normalizeSearchText(extractClubSearchTerm(name || ''));
}

export function sortFinishedMatchesAsc(allMatches: Match[]): Match[] {
  return allMatches
    .filter(
      (m) => isFinishedStatus(m.status) && m.home_score != null && m.away_score != null
    )
    .slice()
    .sort((a, b) => {
      const ta = a.match_time ? new Date(a.match_time).getTime() : 0;
      const tb = b.match_time ? new Date(b.match_time).getTime() : 0;
      return ta - tb;
    });
}

function applyEloUpdate(
  eloMap: Map<string, number>,
  m: Match
): { hKey: string; aKey: string; newHome: number; newAway: number } | null {
  const hKey = getClubKey(m.home_team);
  const aKey = getClubKey(m.away_team);
  if (!hKey || !aKey) return null;

  const rH = eloMap.get(hKey) ?? BASE_ELO;
  const rA = eloMap.get(aKey) ?? BASE_ELO;
  const hGoals = Number(m.home_score) || 0;
  const aGoals = Number(m.away_score) || 0;

  const expectedHome =
    1 / (1 + Math.pow(10, (rA - (rH + HOME_ELO_ADVANTAGE)) / 400));
  const actualHome = hGoals > aGoals ? 1 : hGoals < aGoals ? 0 : 0.5;

  const goalDiff = Math.abs(hGoals - aGoals);
  const marginMultiplier = goalDiff > 0 ? 1 + Math.log(goalDiff + 1) * 0.65 : 1;
  const delta = 24 * marginMultiplier * (actualHome - expectedHome);

  const newHome = rH + delta;
  const newAway = rA - delta;
  eloMap.set(hKey, newHome);
  eloMap.set(aKey, newAway);

  return { hKey, aKey, newHome, newAway };
}

export function computeDynamicEloMap(allMatches: Match[]): Map<string, number> {
  const eloMap = new Map<string, number>();
  const finishedSorted = sortFinishedMatchesAsc(allMatches);

  for (const m of finishedSorted) {
    applyEloUpdate(eloMap, m);
  }
  return eloMap;
}

export function computeEloTrajectory(
  teamName: string,
  allMatches: Match[],
  limit = 8
): EloPoint[] {
  const eloMap = new Map<string, number>();
  const finishedSorted = sortFinishedMatchesAsc(allMatches);
  const points: EloPoint[] = [];

  for (const m of finishedSorted) {
    const res = applyEloUpdate(eloMap, m);
    if (!res) continue;

    const isHome = isSameClubName(m.home_team, teamName);
    const isAway = isSameClubName(m.away_team, teamName);
    if (!isHome && !isAway) continue;

    const hGoals = Number(m.home_score) || 0;
    const aGoals = Number(m.away_score) || 0;
    const result: 'W' | 'D' | 'L' =
      hGoals === aGoals
        ? 'D'
        : (isHome && hGoals > aGoals) || (isAway && aGoals > hGoals)
        ? 'W'
        : 'L';

    const opp = isHome ? m.away_team : m.home_team;
    const elo = Math.round(isHome ? res.newHome : res.newAway);
    points.push({
      matchLabel: `${opp} (${hGoals}-${aGoals})`,
      elo,
      result,
    });
  }

  return points.slice(-limit);
}

export function computeRestDays(
  teamName: string,
  targetMatchTime: string | undefined,
  allMatches: Match[]
): number | null {
  const targetMs = targetMatchTime ? new Date(targetMatchTime).getTime() : Date.now();
  if (!Number.isFinite(targetMs) || targetMs <= 0) return null;

  let latestMs = 0;
  for (const m of allMatches) {
    if (!isFinishedStatus(m.status) || !m.match_time) continue;
    if (!isSameClubName(m.home_team, teamName) && !isSameClubName(m.away_team, teamName)) {
      continue;
    }
    const ms = new Date(m.match_time).getTime();
    if (Number.isFinite(ms) && ms < targetMs && ms > latestMs) {
      latestMs = ms;
    }
  }

  if (latestMs <= 0) return null;
  const days = (targetMs - latestMs) / (1000 * 60 * 60 * 24);
  return Math.max(1, Math.min(30, Math.round(days)));
}
