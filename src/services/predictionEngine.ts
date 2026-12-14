import { isFinishedStatus } from '../constants/matchStatus';
import { Match } from '../types/football';
import {
  MarketImpliedMetrics,
  MatchOddsRow,
  PredictionFactor,
  WhatIfScenario,
} from '../types/prediction';
import { isSameClubName } from '../utils/textNormalize';
import {
  buildDixonColesMatrix,
  DixonColesResult,
  solveMarketImpliedMetrics,
} from './prediction/dixonColes';
import {
  BASE_ELO,
  computeDynamicEloMap,
  computeRestDays,
  getClubKey,
  HOME_ELO_ADVANTAGE,
} from './prediction/eloModel';
import { TeamXgMap } from './predictionDataLoader';

export interface ScoreProbability {
  score: string;
  probability: number;
}

export interface H2HSummary {
  total: number;
  homeWins: number;
  draws: number;
  awayWins: number;
}

export interface MatchPredictionResult {
  homeWinProb: number;
  drawProb: number;
  awayWinProb: number;
  homeExpectedGoals: number;
  awayExpectedGoals: number;
  homeElo: number;
  awayElo: number;
  homeRestDays: number | null;
  awayRestDays: number | null;
  fairHandicapLine: number;
  fairHandicapHomeCoverProb: number;
  fairGoalLine: number;
  fairGoalLineOverProb: number;
  mostLikelyScore: string;
  topScores: ScoreProbability[];
  scoreMatrix: number[][];
  maxMatrixProb: number;
  over25Prob: number;
  bttsProb: number;
  confidence: 'Cao' | 'Trung bình' | 'Thấp';
  confidenceScore: number;
  h2h: H2HSummary;
  usedRealXg: boolean;
  usedStatsXg: boolean;
  usedMarketBlend: boolean;
  sampleMatchesUsed: number;
  factors: PredictionFactor[];
  marketMetrics: MarketImpliedMetrics | null;
  insights: string[];
}

export interface PredictMatchOptions {
  targetMatchTime?: string;
  scenario?: WhatIfScenario;
  odds?: MatchOddsRow | null;
}

const LEAGUE_AVG_GOALS = 1.38;

interface TeamAttackDefense {
  attack: number;
  defense: number;
  sampleCount: number;
  directXgSamples: number;
  statsXgSamples: number;
}

function aggregateOpponentAdjustedGoals(
  matches: Match[],
  teamName: string,
  xgMap: TeamXgMap,
  eloMap: Map<string, number>,
  priorWeight: number
) {
  let weightedFor = 0;
  let weightedAgainst = 0;
  let totalWeight = 0;
  let directXgSamples = 0;
  let statsXgSamples = 0;

  matches.forEach((m, idx) => {
    const isHome = isSameClubName(m.home_team, teamName);
    const opponentName = isHome ? m.away_team : m.home_team;
    const rawFor = Number(isHome ? m.home_score : m.away_score) || 0;
    const rawAgainst = Number(isHome ? m.away_score : m.home_score) || 0;

    const xgEntry = xgMap[String(m.event_id)];
    let effectiveFor = rawFor;
    let effectiveAgainst = rawAgainst;

    if (xgEntry) {
      if (xgEntry.isEstimated) statsXgSamples += 1;
      else directXgSamples += 1;

      const xgFor = isHome ? xgEntry.homeXg : xgEntry.awayXg;
      const xgAgainst = isHome ? xgEntry.awayXg : xgEntry.homeXg;
      const xgWeight = xgEntry.isEstimated ? 0.5 : 0.65;
      effectiveFor = xgWeight * xgFor + (1 - xgWeight) * rawFor;
      effectiveAgainst = xgWeight * xgAgainst + (1 - xgWeight) * rawAgainst;
    }

    // Điều chỉnh nhẹ theo sức mạnh Elo của đối thủ vừa gặp (Strength of Schedule)
    const oppElo = eloMap.get(getClubKey(opponentName)) ?? BASE_ELO;
    const oppStrengthFactor = Math.min(1.18, Math.max(0.84, Math.exp((oppElo - BASE_ELO) / 1400)));
    const adjustedFor = effectiveFor * oppStrengthFactor;
    const adjustedAgainst = effectiveAgainst / oppStrengthFactor;

    const weight = Math.pow(0.93, idx);
    weightedFor += adjustedFor * weight;
    weightedAgainst += adjustedAgainst * weight;
    totalWeight += weight;
  });

  const avgFor = (weightedFor + priorWeight * LEAGUE_AVG_GOALS) / (totalWeight + priorWeight);
  const avgAgainst =
    (weightedAgainst + priorWeight * LEAGUE_AVG_GOALS) / (totalWeight + priorWeight);

  return {
    attack: avgFor / LEAGUE_AVG_GOALS,
    defense: avgAgainst / LEAGUE_AVG_GOALS,
    directXgSamples,
    statsXgSamples,
  };
}

function computeTeamStrength(
  teamName: string,
  venue: 'HOME' | 'AWAY',
  allMatches: Match[],
  xgMap: TeamXgMap,
  eloMap: Map<string, number>
): TeamAttackDefense {
  const allTeamFinished = allMatches
    .filter(
      (m) =>
        isFinishedStatus(m.status) &&
        m.home_score != null &&
        m.away_score != null &&
        (isSameClubName(m.home_team, teamName) || isSameClubName(m.away_team, teamName))
    )
    .slice()
    .sort((a, b) => {
      const ta = a.match_time ? new Date(a.match_time).getTime() : 0;
      const tb = b.match_time ? new Date(b.match_time).getTime() : 0;
      return tb - ta;
    });

  const recentOverall = allTeamFinished.slice(0, 14);
  if (recentOverall.length === 0) {
    return { attack: 1.0, defense: 1.0, sampleCount: 0, directXgSamples: 0, statsXgSamples: 0 };
  }

  const recentVenue = allTeamFinished
    .filter((m) =>
      venue === 'HOME'
        ? isSameClubName(m.home_team, teamName)
        : isSameClubName(m.away_team, teamName)
    )
    .slice(0, 8);

  const overallAgg = aggregateOpponentAdjustedGoals(recentOverall, teamName, xgMap, eloMap, 2.0);
  const venueAgg =
    recentVenue.length > 0
      ? aggregateOpponentAdjustedGoals(recentVenue, teamName, xgMap, eloMap, 2.4)
      : overallAgg;

  const venueBlend = recentVenue.length >= 3 ? 0.32 : 0.15;

  return {
    attack: overallAgg.attack * (1 - venueBlend) + venueAgg.attack * venueBlend,
    defense: overallAgg.defense * (1 - venueBlend) + venueAgg.defense * venueBlend,
    sampleCount: recentOverall.length,
    directXgSamples: overallAgg.directXgSamples,
    statsXgSamples: overallAgg.statsXgSamples,
  };
}

function computeH2H(homeTeam: string, awayTeam: string, allMatches: Match[]): H2HSummary {
  let homeWins = 0;
  let draws = 0;
  let awayWins = 0;

  for (const m of allMatches) {
    if (!isFinishedStatus(m.status) || m.home_score == null || m.away_score == null) continue;

    const sameOrder =
      isSameClubName(m.home_team, homeTeam) && isSameClubName(m.away_team, awayTeam);
    const reverseOrder =
      isSameClubName(m.home_team, awayTeam) && isSameClubName(m.away_team, homeTeam);

    if (!sameOrder && !reverseOrder) continue;

    const hGoals = Number(m.home_score) || 0;
    const aGoals = Number(m.away_score) || 0;

    if (hGoals === aGoals) draws += 1;
    else if ((sameOrder && hGoals > aGoals) || (reverseOrder && aGoals > hGoals)) homeWins += 1;
    else awayWins += 1;
  }

  return { total: homeWins + draws + awayWins, homeWins, draws, awayWins };
}

function getRestFactor(restDays: number | null): number {
  if (restDays == null) return 1.0;
  if (restDays <= 2) return 0.94;
  if (restDays === 3) return 0.97;
  if (restDays >= 7) return 1.02;
  return 1.0;
}

export function predictMatchOutcome(
  homeTeam: string,
  awayTeam: string,
  allMatches: Match[],
  xgMap: TeamXgMap = {},
  options: PredictMatchOptions = {}
): MatchPredictionResult {
  const { targetMatchTime, scenario, odds } = options;
  const eloMap = computeDynamicEloMap(allMatches);
  const homeEloRaw = eloMap.get(getClubKey(homeTeam)) ?? BASE_ELO;
  const awayEloRaw = eloMap.get(getClubKey(awayTeam)) ?? BASE_ELO;

  const homeStr = computeTeamStrength(homeTeam, 'HOME', allMatches, xgMap, eloMap);
  const awayStr = computeTeamStrength(awayTeam, 'AWAY', allMatches, xgMap, eloMap);
  const h2h = computeH2H(homeTeam, awayTeam, allMatches);
  const homeRestDays = computeRestDays(homeTeam, targetMatchTime, allMatches);
  const awayRestDays = computeRestDays(awayTeam, targetMatchTime, allMatches);

  const isNeutral = Boolean(scenario?.neutralVenue);
  const homeAdvElo = isNeutral ? 0 : HOME_ELO_ADVANTAGE;
  const h2hEdge = h2h.total > 0 ? ((h2h.homeWins - h2h.awayWins) / (h2h.total + 2)) * 0.08 : 0;

  const eloDiff = homeEloRaw + homeAdvElo - awayEloRaw;
  const eloFactorHome = Math.min(1.38, Math.max(0.72, Math.exp(eloDiff / 1150) + h2hEdge));
  const eloFactorAway = Math.min(1.38, Math.max(0.72, Math.exp(-eloDiff / 1150) - h2hEdge));

  const venueHomeMult = isNeutral ? 1.0 : 1.08;
  const venueAwayMult = isNeutral ? 1.0 : 0.93;
  const restHomeMult = getRestFactor(homeRestDays);
  const restAwayMult = getRestFactor(awayRestDays);

  const missingHomeMult = scenario?.homeKeyMissing ? 0.85 : 1.0;
  const missingAwayMult = scenario?.awayKeyMissing ? 0.85 : 1.0;
  const tempoMult =
    scenario?.tempo === 'OPEN' ? 1.14 : scenario?.tempo === 'TIGHT' ? 0.86 : 1.0;

  let lambdaHome = Math.min(
    3.6,
    Math.max(
      0.32,
      LEAGUE_AVG_GOALS *
        homeStr.attack *
        awayStr.defense *
        venueHomeMult *
        eloFactorHome *
        restHomeMult *
        missingHomeMult *
        tempoMult
    )
  );
  let lambdaAway = Math.min(
    3.4,
    Math.max(
      0.28,
      LEAGUE_AVG_GOALS *
        awayStr.attack *
        homeStr.defense *
        venueAwayMult *
        eloFactorAway *
        restAwayMult *
        missingAwayMult *
        tempoMult
    )
  );

  // Xác định tham chiếu thị trường (từ bảng match_odds hoặc người dùng nhập thử)
  const hasManualMarket =
    scenario?.manualHandicapLine != null || scenario?.manualGoalLine != null;
  const effectiveOdds: MatchOddsRow | null = hasManualMarket
    ? {
        ...(odds || {}),
        handicap_line: scenario?.manualHandicapLine ?? odds?.handicap_line ?? null,
        goal_line: scenario?.manualGoalLine ?? odds?.goal_line ?? null,
        provider: hasManualMarket ? 'Tham chiếu tùy chỉnh' : odds?.provider,
      }
    : odds || null;
  const marketMetrics = solveMarketImpliedMetrics(effectiveOdds, hasManualMarket);

  let usedMarketBlend = false;
  if (
    scenario?.useMarketBlend &&
    marketMetrics?.expectedHomeGoals != null &&
    marketMetrics?.expectedAwayGoals != null
  ) {
    lambdaHome = Number((lambdaHome * 0.62 + marketMetrics.expectedHomeGoals * 0.38).toFixed(3));
    lambdaAway = Number((lambdaAway * 0.62 + marketMetrics.expectedAwayGoals * 0.38).toFixed(3));
    usedMarketBlend = true;
  }

  const dc: DixonColesResult = buildDixonColesMatrix(lambdaHome, lambdaAway, 6, -0.06);
  const usedRealXg = homeStr.directXgSamples + awayStr.directXgSamples > 0;
  const usedStatsXg = homeStr.statsXgSamples + awayStr.statsXgSamples > 0;
  const sampleMatchesUsed = homeStr.sampleCount + awayStr.sampleCount;

  const sampleScore = Math.min(28, sampleMatchesUsed) * 2.0;
  const xgBonus = usedRealXg ? 18 : usedStatsXg ? 12 : 0;
  const marketBonus = usedMarketBlend ? 6 : 0;
  const clarityBonus = Math.min(26, Math.abs(dc.homeWinProb - dc.awayWinProb) * 0.55);
  const confidenceScore = Math.min(
    96,
    Math.round(sampleScore + xgBonus + marketBonus + clarityBonus)
  );
  const confidence: 'Cao' | 'Trung bình' | 'Thấp' =
    confidenceScore >= 68 ? 'Cao' : confidenceScore >= 45 ? 'Trung bình' : 'Thấp';

  const homeElo = Math.round(homeEloRaw);
  const awayElo = Math.round(awayEloRaw);
  const rawEloGap = homeElo - awayElo;

  const formGap = (homeStr.attack / Math.max(0.4, homeStr.defense)) -
    (awayStr.attack / Math.max(0.4, awayStr.defense));
  const restDiff =
    homeRestDays != null && awayRestDays != null ? homeRestDays - awayRestDays : 0;

  const factors: PredictionFactor[] = [
    {
      key: 'elo',
      label: 'Elo nền',
      impact: Math.max(-100, Math.min(100, Math.round(rawEloGap / 2.2))),
      detail: `${homeElo} vs ${awayElo}`,
    },
    {
      key: 'xg_form',
      label: 'Phong độ công/thủ',
      impact: Math.max(-100, Math.min(100, Math.round(formGap * 45))),
      detail: `${homeStr.attack.toFixed(2)}/${homeStr.defense.toFixed(2)} vs ${awayStr.attack.toFixed(2)}/${awayStr.defense.toFixed(2)}`,
    },
    {
      key: 'venue',
      label: 'Lợi thế sân bãi',
      impact: isNeutral ? 0 : 38,
      detail: isNeutral ? 'Sân trung lập' : `Sân nhà ${homeTeam}`,
    },
    {
      key: 'h2h',
      label: 'Đối đầu H2H',
      impact:
        h2h.total > 0
          ? Math.max(-100, Math.min(100, Math.round(((h2h.homeWins - h2h.awayWins) / h2h.total) * 70)))
          : 0,
      detail: h2h.total > 0 ? `${h2h.homeWins}T - ${h2h.draws}H - ${h2h.awayWins}B` : 'Chưa gặp',
    },
    {
      key: 'rest',
      label: 'Thể lực / Ngày nghỉ',
      impact: Math.max(-60, Math.min(60, restDiff * 14)),
      detail:
        homeRestDays != null && awayRestDays != null
          ? `${homeRestDays} ngày vs ${awayRestDays} ngày`
          : 'Chưa đủ dữ liệu lịch',
    },
  ];

  const insights: string[] = [];
  if (Math.abs(rawEloGap) >= 45) {
    const stronger = rawEloGap > 0 ? homeTeam : awayTeam;
    insights.push(
      `${stronger} đang nhỉnh hơn ${Math.abs(rawEloGap)} điểm Elo (đã hiệu chỉnh theo độ mạnh đối thủ).`
    );
  } else {
    insights.push(
      `Tương quan Elo cân bằng (${homeElo} vs ${awayElo}), yếu tố sân bãi và thể lực đóng vai trò then chốt.`
    );
  }

  const xgSourceText = usedRealXg
    ? 'xG thực tế'
    : usedStatsXg
    ? 'xG quy đổi từ cú sút'
    : 'hiệu suất bàn thắng';
  insights.push(
    `Từ ${xgSourceText}: kỳ vọng ${lambdaHome.toFixed(2)} - ${lambdaAway.toFixed(2)} bàn (Chấp cân bằng ${dc.fairHandicapLine > 0 ? `+${dc.fairHandicapLine}` : dc.fairHandicapLine}).`
  );

  if (homeRestDays != null && awayRestDays != null && Math.abs(restDiff) >= 2) {
    const fresher = restDiff > 0 ? homeTeam : awayTeam;
    insights.push(
      `Lợi thế thể lực nghiêng về ${fresher} (nghỉ ${Math.max(homeRestDays, awayRestDays)} ngày so với ${Math.min(homeRestDays, awayRestDays)} ngày).`
    );
  } else if (h2h.total > 0) {
    insights.push(
      `Đối đầu gần đây (${h2h.total} trận): ${homeTeam} thắng ${h2h.homeWins}, hòa ${h2h.draws}, ${awayTeam} thắng ${h2h.awayWins}.`
    );
  }

  return {
    homeWinProb: dc.homeWinProb,
    drawProb: dc.drawProb,
    awayWinProb: dc.awayWinProb,
    homeExpectedGoals: Number(lambdaHome.toFixed(2)),
    awayExpectedGoals: Number(lambdaAway.toFixed(2)),
    homeElo,
    awayElo,
    homeRestDays,
    awayRestDays,
    fairHandicapLine: dc.fairHandicapLine,
    fairHandicapHomeCoverProb: dc.fairHandicapHomeCoverProb,
    fairGoalLine: dc.fairGoalLine,
    fairGoalLineOverProb: dc.fairGoalLineOverProb,
    mostLikelyScore: dc.topScores[0]?.score || '1 - 1',
    topScores: dc.topScores,
    scoreMatrix: dc.matrix,
    maxMatrixProb: dc.maxProb,
    over25Prob: dc.over25Prob,
    bttsProb: dc.bttsProb,
    confidence,
    confidenceScore,
    h2h,
    usedRealXg,
    usedStatsXg,
    usedMarketBlend,
    sampleMatchesUsed,
    factors,
    marketMetrics,
    insights,
  };
}
