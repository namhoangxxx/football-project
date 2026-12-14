export interface ScorelineProbability {
  homeGoals: number;
  awayGoals: number;
  probability: number;
  label: string;
}

export interface MatchPredictionMetrics {
  expectedHomeGoals: number;
  expectedAwayGoals: number;
  homeWinProb: number;
  drawProb: number;
  awayWinProb: number;
  over25Prob: number;
  under25Prob: number;
  bttsYesProb: number;
  bttsNoProb: number;
  scoreMatrix: number[][];
  maxMatrixProb: number;
  topScorelines: ScorelineProbability[];
}

export interface MatchOddsRow {
  event_id?: string | number;
  handicap_line?: number | null;
  home_handicap_odds?: number | null;
  away_handicap_odds?: number | null;
  goal_line?: number | null;
  over_odds?: number | null;
  under_odds?: number | null;
  home_win_odds?: number | null;
  draw_odds?: number | null;
  away_win_odds?: number | null;
  provider?: string | null;
  updated_at?: string | null;
}

export type TempoMode = 'TIGHT' | 'NORMAL' | 'OPEN';

export interface WhatIfScenario {
  neutralVenue?: boolean;
  homeKeyMissing?: boolean;
  awayKeyMissing?: boolean;
  tempo?: TempoMode;
  useMarketBlend?: boolean;
  manualHandicapLine?: number | null;
  manualGoalLine?: number | null;
}

export interface PredictionFactor {
  key: string;
  label: string;
  /** Âm = nghiêng đội khách, Dương = nghiêng đội nhà (-100..+100) */
  impact: number;
  detail: string;
}

export interface MarketImpliedMetrics {
  handicapLine: number | null;
  goalLine: number | null;
  homeWinProb: number;
  drawProb: number;
  awayWinProb: number;
  expectedHomeGoals: number | null;
  expectedAwayGoals: number | null;
  provider: string;
  isManual: boolean;
}

export interface EloPoint {
  matchLabel: string;
  elo: number;
  result: 'W' | 'D' | 'L';
}

export interface GoalscorerCandidate {
  id: string;
  name: string;
  teamSide: 'HOME' | 'AWAY';
  teamName: string;
  pos: string;
  goals: number;
  assists: number;
  appearances: number;
  goalProb: number;
}

export interface BacktestSummary {
  totalEvaluated: number;
  outcomeAccuracy: number;
  over25Accuracy: number;
  brierScore: number;
}

export interface PreMatchAuditResult {
  predictedHomeWin: number;
  predictedDraw: number;
  predictedAwayWin: number;
  predictedPick: 'HOME' | 'DRAW' | 'AWAY';
  actualOutcome: 'HOME' | 'DRAW' | 'AWAY';
  predictedScore: string;
  actualScore: string;
  fairHandicapLine: number;
  predictedOver25: number;
  actualOver25: boolean;
  isOutcomeCorrect: boolean;
  isOver25Correct: boolean;
  sampleMatchesUsed: number;
}
