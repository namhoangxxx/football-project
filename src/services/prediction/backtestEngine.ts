import { isFinishedStatus } from '../../constants/matchStatus';
import { Match } from '../../types/football';
import { BacktestSummary, PreMatchAuditResult } from '../../types/prediction';
import { predictMatchOutcome } from '../predictionEngine';
import { sortFinishedMatchesAsc } from './eloModel';

let cachedTrackKey = '';
let cachedTrackSummary: BacktestSummary | null = null;

function getOutcomeSide(homeGoals: number, awayGoals: number): 'HOME' | 'DRAW' | 'AWAY' {
  if (homeGoals > awayGoals) return 'HOME';
  if (homeGoals < awayGoals) return 'AWAY';
  return 'DRAW';
}

function getPredictedPick(h: number, d: number, a: number): 'HOME' | 'DRAW' | 'AWAY' {
  if (h >= d && h >= a) return 'HOME';
  if (a >= h && a >= d) return 'AWAY';
  return 'DRAW';
}

export function evaluatePreMatchAudit(
  targetMatch: Match,
  allMatches: Match[]
): PreMatchAuditResult | null {
  if (
    !isFinishedStatus(targetMatch.status) ||
    targetMatch.home_score == null ||
    targetMatch.away_score == null
  ) {
    return null;
  }

  const targetMs = targetMatch.match_time
    ? new Date(targetMatch.match_time).getTime()
    : Number.MAX_SAFE_INTEGER;

  // Chỉ lấy các trận diễn ra TRƯỚC giờ bóng lăn của trận mục tiêu để đảm bảo tính trung thực backtest
  const historicalMatches = allMatches.filter((m) => {
    if (String(m.event_id) === String(targetMatch.event_id)) return false;
    if (!isFinishedStatus(m.status)) return false;
    const ms = m.match_time ? new Date(m.match_time).getTime() : 0;
    return ms > 0 && ms < targetMs;
  });

  const pred = predictMatchOutcome(
    targetMatch.home_team,
    targetMatch.away_team,
    historicalMatches,
    {},
    { targetMatchTime: targetMatch.match_time }
  );

  if (pred.sampleMatchesUsed < 4) return null;

  const hScore = Number(targetMatch.home_score) || 0;
  const aScore = Number(targetMatch.away_score) || 0;
  const actualOutcome = getOutcomeSide(hScore, aScore);
  const predictedPick = getPredictedPick(pred.homeWinProb, pred.drawProb, pred.awayWinProb);
  const actualOver25 = hScore + aScore >= 3;

  return {
    predictedHomeWin: pred.homeWinProb,
    predictedDraw: pred.drawProb,
    predictedAwayWin: pred.awayWinProb,
    predictedPick,
    actualOutcome,
    predictedScore: pred.mostLikelyScore,
    actualScore: `${hScore} - ${aScore}`,
    fairHandicapLine: pred.fairHandicapLine,
    predictedOver25: pred.over25Prob,
    actualOver25,
    isOutcomeCorrect: predictedPick === actualOutcome,
    isOver25Correct: (pred.over25Prob >= 50) === actualOver25,
    sampleMatchesUsed: pred.sampleMatchesUsed,
  };
}

export function computeModelTrackRecord(
  allMatches: Match[],
  maxMatches = 45
): BacktestSummary {
  const finishedAsc = sortFinishedMatchesAsc(allMatches);
  if (finishedAsc.length < 20) {
    return { totalEvaluated: 0, outcomeAccuracy: 0, over25Accuracy: 0, brierScore: 0 };
  }

  const lastId = String(finishedAsc[finishedAsc.length - 1]?.event_id || '');
  const cacheKey = `${finishedAsc.length}:${lastId}:${maxMatches}`;
  if (cachedTrackKey === cacheKey && cachedTrackSummary) {
    return cachedTrackSummary;
  }

  const startIdx = Math.max(15, finishedAsc.length - maxMatches);
  let evaluated = 0;
  let correctOutcome = 0;
  let correctOver25 = 0;
  let totalBrier = 0;

  for (let i = startIdx; i < finishedAsc.length; i++) {
    const m = finishedAsc[i];
    const prior = finishedAsc.slice(0, i);
    const pred = predictMatchOutcome(m.home_team, m.away_team, prior, {}, { targetMatchTime: m.match_time });
    if (pred.sampleMatchesUsed < 6) continue;

    const hScore = Number(m.home_score) || 0;
    const aScore = Number(m.away_score) || 0;
    const actual = getOutcomeSide(hScore, aScore);
    const pick = getPredictedPick(pred.homeWinProb, pred.drawProb, pred.awayWinProb);
    const actualOver25 = hScore + aScore >= 3;

    if (pick === actual) correctOutcome += 1;
    if ((pred.over25Prob >= 50) === actualOver25) correctOver25 += 1;

    const pH = pred.homeWinProb / 100;
    const pD = pred.drawProb / 100;
    const pA = pred.awayWinProb / 100;
    const yH = actual === 'HOME' ? 1 : 0;
    const yD = actual === 'DRAW' ? 1 : 0;
    const yA = actual === 'AWAY' ? 1 : 0;
    totalBrier += ((pH - yH) ** 2 + (pD - yD) ** 2 + (pA - yA) ** 2) / 3;

    evaluated += 1;
  }

  const summary: BacktestSummary =
    evaluated > 0
      ? {
          totalEvaluated: evaluated,
          outcomeAccuracy: Math.round((correctOutcome / evaluated) * 100),
          over25Accuracy: Math.round((correctOver25 / evaluated) * 100),
          brierScore: Number((totalBrier / evaluated).toFixed(3)),
        }
      : { totalEvaluated: 0, outcomeAccuracy: 0, over25Accuracy: 0, brierScore: 0 };

  cachedTrackKey = cacheKey;
  cachedTrackSummary = summary;
  return summary;
}
