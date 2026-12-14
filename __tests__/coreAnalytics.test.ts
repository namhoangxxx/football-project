import {
  formatMatchStatusLabel,
  isCancelledOrPostponedStatus,
  isFinishedStatus,
  isLiveStatus,
  isUpcomingStatus,
} from '../src/constants/matchStatus';
import { predictMatchOutcome } from '../src/services/predictionEngine';
import { evaluatePreMatchAudit } from '../src/services/prediction/backtestEngine';
import {
  buildDixonColesMatrix,
  solveMarketImpliedMetrics,
} from '../src/services/prediction/dixonColes';
import {
  computeEloTrajectory,
  computeRestDays,
} from '../src/services/prediction/eloModel';
import { Match } from '../src/types/football';
import { buildPoissonPrediction } from '../src/utils/poissonCalculator';
import {
  isSameClubName,
  isSamePlayerName,
  matchesSearchTokens,
  normalizeSearchText,
} from '../src/utils/textNormalize';

describe('matchStatus helpers', () => {
  test('classifies live, upcoming, finished, and postponed statuses case-insensitively', () => {
    expect(isLiveStatus(' in_play ')).toBe(true);
    expect(isLiveStatus('HALFTIME')).toBe(true);
    expect(isUpcomingStatus('scheduled')).toBe(true);
    expect(isUpcomingStatus('TIMED')).toBe(true);
    expect(isFinishedStatus('FINISHED')).toBe(true);
    expect(isFinishedStatus('ft')).toBe(true);
    expect(isCancelledOrPostponedStatus('postponed')).toBe(true);
    expect(isCancelledOrPostponedStatus('CANCELED')).toBe(true);
  });

  test('formats Vietnamese status labels', () => {
    expect(formatMatchStatusLabel('IN_PLAY')).toBe('LIVE');
    expect(formatMatchStatusLabel('PAUSED')).toBe('HT');
    expect(formatMatchStatusLabel('FINISHED')).toBe('FT');
    expect(formatMatchStatusLabel('POSTPONED')).toBe('HOÃN');
    expect(formatMatchStatusLabel('CANCELLED')).toBe('HỦY');
  });
});

describe('poissonCalculator', () => {
  test('builds normalized 1X2 and market probabilities summing to 100%', () => {
    const res = buildPoissonPrediction(1.85, 1.05);
    const total1X2 = Number((res.homeWinProb + res.drawProb + res.awayWinProb).toFixed(1));
    expect(total1X2).toBe(100);
    expect(res.homeWinProb).toBeGreaterThan(res.awayWinProb);
    expect(Number((res.over25Prob + res.under25Prob).toFixed(1))).toBe(100);
    expect(Number((res.bttsYesProb + res.bttsNoProb).toFixed(1))).toBe(100);
    expect(res.topScorelines).toHaveLength(5);
    expect(res.topScorelines[0].probability).toBeGreaterThanOrEqual(
      res.topScorelines[1].probability
    );
  });
});

describe('textNormalize helpers', () => {
  test('normalizes European characters and diacritics', () => {
    expect(normalizeSearchText('Martin Ødegaard')).toBe('martin odegaard');
    expect(normalizeSearchText('Kylian Mbappé')).toBe('kylian mbappe');
    expect(normalizeSearchText('Đội bóng')).toBe('doi bong');
  });

  test('matches club aliases and abbreviated player names', () => {
    expect(isSameClubName('FC Bayern München', 'Bayern Munich')).toBe(true);
    expect(isSameClubName('Paris Saint-Germain FC', 'PSG')).toBe(true);
    expect(isSamePlayerName('B. Saka', 'Bukayo Saka')).toBe(true);
    expect(matchesSearchTokens(['Arsenal FC', 'Real Madrid CF'], 'real madrid')).toBe(true);
  });
});

describe('predictionEngine', () => {
  const sampleMatches: Match[] = [
    {
      event_id: '1',
      home_team: 'Arsenal FC',
      away_team: 'Everton FC',
      home_team_id: 57,
      away_team_id: 62,
      status: 'FINISHED',
      home_score: 3,
      away_score: 0,
      match_time: '2026-01-10T15:00:00Z',
    },
    {
      event_id: '2',
      home_team: 'Everton FC',
      away_team: 'Arsenal FC',
      home_team_id: 62,
      away_team_id: 57,
      status: 'FINISHED',
      home_score: 0,
      away_score: 2,
      match_time: '2026-02-10T15:00:00Z',
    },
  ];

  test('produces higher Elo and win probability for stronger recent team', () => {
    const pred = predictMatchOutcome('Arsenal FC', 'Everton FC', sampleMatches);
    const sum = Number((pred.homeWinProb + pred.drawProb + pred.awayWinProb).toFixed(1));
    expect(sum).toBe(100);
    expect(pred.homeElo).toBeGreaterThan(pred.awayElo);
    expect(pred.homeWinProb).toBeGreaterThan(pred.awayWinProb);
    expect(pred.h2h.total).toBe(2);
    expect(pred.h2h.homeWins).toBe(2);
    expect(pred.fairHandicapLine).toBeLessThan(0);
    expect(pred.factors.length).toBeGreaterThanOrEqual(5);
  });

  test('applies What-If modifiers and Market Blend calibration', () => {
    const base = predictMatchOutcome('Arsenal FC', 'Everton FC', sampleMatches);
    const missingHome = predictMatchOutcome('Arsenal FC', 'Everton FC', sampleMatches, {}, {
      scenario: { homeKeyMissing: true, neutralVenue: true },
    });
    expect(missingHome.homeExpectedGoals).toBeLessThan(base.homeExpectedGoals);
    expect(missingHome.homeWinProb).toBeLessThan(base.homeWinProb);

    const blended = predictMatchOutcome('Arsenal FC', 'Everton FC', sampleMatches, {}, {
      scenario: { useMarketBlend: true, manualHandicapLine: 0.5, manualGoalLine: 2.5 },
    });
    expect(blended.usedMarketBlend).toBe(true);
    expect(blended.marketMetrics?.handicapLine).toBe(0.5);
  });
});

describe('dixonColes, eloModel & backtestEngine', () => {
  test('solves fair handicap and market implied probabilities', () => {
    const dc = buildDixonColesMatrix(2.1, 0.9);
    expect(dc.fairHandicapLine).toBeLessThanOrEqual(-0.75);
    expect(dc.homeWinProb + dc.drawProb + dc.awayWinProb).toBe(100);

    const solved = solveMarketImpliedMetrics({
      handicap_line: -0.75,
      goal_line: 2.75,
      home_handicap_odds: 1.9,
      away_handicap_odds: 1.95,
    });
    expect(solved).not.toBeNull();
    expect(solved!.homeWinProb).toBeGreaterThan(solved!.awayWinProb);
    expect(solved!.expectedHomeGoals!).toBeGreaterThan(solved!.expectedAwayGoals!);
  });

  test('computes Elo trajectory, rest days, and causal pre-match audit', () => {
    const history: Match[] = [
      {
        event_id: 'm1',
        home_team: 'Arsenal FC',
        away_team: 'Chelsea FC',
        home_team_id: 57,
        away_team_id: 61,
        status: 'FINISHED',
        home_score: 2,
        away_score: 0,
        match_time: '2026-01-01T15:00:00Z',
      },
      {
        event_id: 'm2',
        home_team: 'Liverpool FC',
        away_team: 'Arsenal FC',
        home_team_id: 64,
        away_team_id: 57,
        status: 'FINISHED',
        home_score: 1,
        away_score: 1,
        match_time: '2026-01-08T15:00:00Z',
      },
      {
        event_id: 'm3',
        home_team: 'Everton FC',
        away_team: 'Chelsea FC',
        home_team_id: 62,
        away_team_id: 61,
        status: 'FINISHED',
        home_score: 1,
        away_score: 2,
        match_time: '2026-01-03T15:00:00Z',
      },
      {
        event_id: 'm4',
        home_team: 'Liverpool FC',
        away_team: 'Everton FC',
        home_team_id: 64,
        away_team_id: 62,
        status: 'FINISHED',
        home_score: 2,
        away_score: 0,
        match_time: '2026-01-09T15:00:00Z',
      },
      {
        event_id: 'm5',
        home_team: 'Arsenal FC',
        away_team: 'Everton FC',
        home_team_id: 57,
        away_team_id: 62,
        status: 'FINISHED',
        home_score: 3,
        away_score: 1,
        match_time: '2026-01-12T15:00:00Z',
      },
    ];

    const traj = computeEloTrajectory('Arsenal FC', history, 8);
    expect(traj).toHaveLength(3);
    expect(traj[0].result).toBe('W');
    expect(computeRestDays('Arsenal FC', '2026-01-12T15:00:00Z', history)).toBe(4);

    const audit = evaluatePreMatchAudit(history[4], history);
    expect(audit).not.toBeNull();
    expect(audit!.actualScore).toBe('3 - 1');
  });
});
