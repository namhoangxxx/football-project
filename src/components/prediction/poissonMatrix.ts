import { buildDixonColesMatrix } from '../../services/prediction/dixonColes';

export interface ScoreMatrixData {
  matrix: number[][];
  maxProb: number;
}

export function buildScoreMatrix(homeXg: number, awayXg: number): ScoreMatrixData {
  const dc = buildDixonColesMatrix(homeXg, awayXg, 4, -0.06);
  return {
    matrix: dc.matrix,
    maxProb: dc.maxProb,
  };
}
