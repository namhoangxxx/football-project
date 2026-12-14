import { MarketImpliedMetrics, MatchOddsRow } from '../../types/prediction';

export interface ScoreMatrixEntry {
  score: string;
  homeGoals: number;
  awayGoals: number;
  probability: number;
}

export interface DixonColesResult {
  matrix: number[][];
  maxProb: number;
  homeWinProb: number;
  drawProb: number;
  awayWinProb: number;
  over25Prob: number;
  bttsProb: number;
  topScores: Array<{ score: string; probability: number }>;
  fairHandicapLine: number;
  fairHandicapHomeCoverProb: number;
  fairGoalLine: number;
  fairGoalLineOverProb: number;
}

function factorial(n: number): number {
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

function poissonPmf(k: number, lambda: number): number {
  const safe = Math.max(0.05, lambda);
  return (Math.pow(safe, k) * Math.exp(-safe)) / factorial(k);
}

export function normalize1X2Percentages(raw: [number, number, number]): [number, number, number] {
  const sum = raw[0] + raw[1] + raw[2] || 1;
  const exact = raw.map((v) => (v / sum) * 100);
  const floored = exact.map((v) => Math.floor(v));
  const remainder = 100 - (floored[0] + floored[1] + floored[2]);
  const order = [0, 1, 2].sort((a, b) => exact[b] - floored[b] - (exact[a] - floored[a]));
  for (let i = 0; i < remainder; i++) {
    floored[order[i % 3]] += 1;
  }
  return [floored[0], floored[1], floored[2]];
}

function computeHandicapCoverProb(
  entries: ScoreMatrixEntry[],
  line: number,
  totalProb: number
): number {
  let homeExpectation = 0;
  for (const e of entries) {
    const p = e.probability / (totalProb || 1);
    const diff = e.homeGoals + line - e.awayGoals;
    if (diff > 0.25) homeExpectation += p;
    else if (Math.abs(diff - 0.25) < 1e-6) homeExpectation += p * 0.75;
    else if (Math.abs(diff) < 1e-6) homeExpectation += p * 0.5;
    else if (Math.abs(diff + 0.25) < 1e-6) homeExpectation += p * 0.25;
  }
  return homeExpectation;
}

function computeGoalLineOverProb(
  entries: ScoreMatrixEntry[],
  line: number,
  totalProb: number
): number {
  let overExpectation = 0;
  for (const e of entries) {
    const p = e.probability / (totalProb || 1);
    const diff = e.homeGoals + e.awayGoals - line;
    if (diff > 0.25) overExpectation += p;
    else if (Math.abs(diff - 0.25) < 1e-6) overExpectation += p * 0.75;
    else if (Math.abs(diff) < 1e-6) overExpectation += p * 0.5;
    else if (Math.abs(diff + 0.25) < 1e-6) overExpectation += p * 0.25;
  }
  return overExpectation;
}

export function buildDixonColesMatrix(
  lambdaHome: number,
  lambdaAway: number,
  maxGoals = 6,
  rho = -0.06
): DixonColesResult {
  let pHome = 0;
  let pDraw = 0;
  let pAway = 0;
  let pOver25 = 0;
  let pBtts = 0;
  let totalMatrix = 0;
  let maxProb = 0;

  const rawEntries: ScoreMatrixEntry[] = [];
  const rawGrid: number[][] = [];

  for (let h = 0; h <= maxGoals; h++) {
    const row: number[] = [];
    for (let a = 0; a <= maxGoals; a++) {
      let tau = 1;
      if (h === 0 && a === 0) tau = 1 - lambdaHome * lambdaAway * rho;
      else if (h === 1 && a === 0) tau = 1 + lambdaAway * rho;
      else if (h === 0 && a === 1) tau = 1 + lambdaHome * rho;
      else if (h === 1 && a === 1) tau = 1 - rho;

      const prob = Math.max(0, poissonPmf(h, lambdaHome) * poissonPmf(a, lambdaAway) * tau);
      totalMatrix += prob;
      row.push(prob);

      if (h > a) pHome += prob;
      else if (h === a) pDraw += prob;
      else pAway += prob;

      if (h + a >= 3) pOver25 += prob;
      if (h >= 1 && a >= 1) pBtts += prob;

      rawEntries.push({
        score: `${h} - ${a}`,
        homeGoals: h,
        awayGoals: a,
        probability: prob,
      });
    }
    rawGrid.push(row);
  }

  const matrix = rawGrid.map((row) =>
    row.map((prob) => {
      const pct = Number(((prob / (totalMatrix || 1)) * 100).toFixed(1));
      if (pct > maxProb) maxProb = pct;
      return pct;
    })
  );

  const topScores = [...rawEntries]
    .sort((x, y) => y.probability - x.probability)
    .slice(0, 4)
    .map((item) => ({
      score: item.score,
      probability: Math.round((item.probability / (totalMatrix || 1)) * 1000) / 10,
    }));

  const [homeWinProb, drawProb, awayWinProb] = normalize1X2Percentages([pHome, pDraw, pAway]);
  const over25Prob = Math.round((pOver25 / (totalMatrix || 1)) * 100);
  const bttsProb = Math.round((pBtts / (totalMatrix || 1)) * 100);

  // Tìm mốc kèo chấp (bước 0.25) cân bằng nhất gần 50%
  let bestHandicap = 0;
  let bestHandicapProb = 0.5;
  let minHandicapDist = Infinity;
  for (let line = -2.0; line <= 2.0; line += 0.25) {
    const cover = computeHandicapCoverProb(rawEntries, line, totalMatrix);
    const dist = Math.abs(cover - 0.5);
    if (dist < minHandicapDist) {
      minHandicapDist = dist;
      bestHandicap = Number(line.toFixed(2));
      bestHandicapProb = cover;
    }
  }

  // Tìm mốc tổng bàn (bước 0.25) cân bằng nhất gần 50%
  let bestGoalLine = 2.5;
  let bestGoalLineProb = 0.5;
  let minGoalDist = Infinity;
  for (let line = 1.5; line <= 4.5; line += 0.25) {
    const overP = computeGoalLineOverProb(rawEntries, line, totalMatrix);
    const dist = Math.abs(overP - 0.5);
    if (dist < minGoalDist) {
      minGoalDist = dist;
      bestGoalLine = Number(line.toFixed(2));
      bestGoalLineProb = overP;
    }
  }

  return {
    matrix,
    maxProb,
    homeWinProb,
    drawProb,
    awayWinProb,
    over25Prob,
    bttsProb,
    topScores,
    fairHandicapLine: bestHandicap,
    fairHandicapHomeCoverProb: Math.round(bestHandicapProb * 100),
    fairGoalLine: bestGoalLine,
    fairGoalLineOverProb: Math.round(bestGoalLineProb * 100),
  };
}

export function formatHandicapLabel(line: number | null | undefined): string {
  if (line == null || Number.isNaN(line)) return 'N/A';
  if (Math.abs(line) < 0.01) return '0';
  return line > 0 ? `+${line}` : `${line}`;
}

export function probToFairOdds(probPercent: number): string {
  if (probPercent <= 1) return '—';
  return (100 / probPercent).toFixed(2);
}

/**
 * Giải ngược đánh giá thị trường từ kèo chấp (Asian Handicap), mốc tổng bàn và/hoặc tỷ lệ 1X2 (đã khử biên vig)
 */
export function solveMarketImpliedMetrics(
  odds: Partial<MatchOddsRow> | null | undefined,
  isManual = false
): MarketImpliedMetrics | null {
  if (!odds) return null;

  const hasHandicap = odds.handicap_line != null && !Number.isNaN(Number(odds.handicap_line));
  const hasGoalLine = odds.goal_line != null && !Number.isNaN(Number(odds.goal_line));
  const has1X2 =
    odds.home_win_odds != null &&
    odds.draw_odds != null &&
    odds.away_win_odds != null &&
    Number(odds.home_win_odds) > 1 &&
    Number(odds.draw_odds) > 1 &&
    Number(odds.away_win_odds) > 1;

  if (!hasHandicap && !hasGoalLine && !has1X2) {
    return null;
  }

  let handicapLine = hasHandicap ? Number(odds.handicap_line) : null;
  let goalLine = hasGoalLine ? Number(odds.goal_line) : null;

  let lambdaH: number | null = null;
  let lambdaA: number | null = null;

  if (handicapLine != null) {
    const effectiveGoalLine = goalLine ?? 2.6;
    let supShift = 0;
    if (
      odds.home_handicap_odds &&
      odds.away_handicap_odds &&
      odds.home_handicap_odds > 1 &&
      odds.away_handicap_odds > 1
    ) {
      const impH = 1 / Number(odds.home_handicap_odds);
      const impA = 1 / Number(odds.away_handicap_odds);
      const pH = impH / (impH + impA);
      supShift = Math.max(-0.2, Math.min(0.2, (pH - 0.5) * 0.7));
    }

    let totalShift = 0;
    if (odds.over_odds && odds.under_odds && odds.over_odds > 1 && odds.under_odds > 1) {
      const impO = 1 / Number(odds.over_odds);
      const impU = 1 / Number(odds.under_odds);
      const pO = impO / (impO + impU);
      totalShift = Math.max(-0.25, Math.min(0.25, (pO - 0.5) * 0.8));
    }

    const expectedSupremacy = -handicapLine + supShift;
    const expectedTotal = effectiveGoalLine + totalShift;

    lambdaH = Math.min(3.8, Math.max(0.3, (expectedTotal + expectedSupremacy) / 2));
    lambdaA = Math.min(3.6, Math.max(0.25, (expectedTotal - expectedSupremacy) / 2));
  }

  let homeWinProb = 33;
  let drawProb = 34;
  let awayWinProb = 33;

  if (has1X2) {
    const rawH = 1 / Number(odds.home_win_odds);
    const rawD = 1 / Number(odds.draw_odds);
    const rawA = 1 / Number(odds.away_win_odds);
    [homeWinProb, drawProb, awayWinProb] = normalize1X2Percentages([rawH, rawD, rawA]);
  } else if (lambdaH != null && lambdaA != null) {
    const solved = buildDixonColesMatrix(lambdaH, lambdaA);
    homeWinProb = solved.homeWinProb;
    drawProb = solved.drawProb;
    awayWinProb = solved.awayWinProb;
    if (goalLine == null) goalLine = solved.fairGoalLine;
  }

  return {
    handicapLine,
    goalLine,
    homeWinProb,
    drawProb,
    awayWinProb,
    expectedHomeGoals: lambdaH != null ? Number(lambdaH.toFixed(2)) : null,
    expectedAwayGoals: lambdaA != null ? Number(lambdaA.toFixed(2)) : null,
    provider: odds.provider || (isManual ? 'Tham khảo thủ công' : 'Thị trường'),
    isManual,
  };
}
