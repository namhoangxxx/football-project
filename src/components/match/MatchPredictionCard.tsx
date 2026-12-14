import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  fetchExpandedPredictionData,
  TeamXgMap,
} from '../../services/predictionDataLoader';
import { predictMatchOutcome } from '../../services/predictionEngine';
import { Match } from '../../types/football';
import { MatchOddsRow, WhatIfScenario } from '../../types/prediction';
import { shareMatchPredictionReport } from '../../utils/shareReport';
import { AppIcon } from '../common/AppIcon';
import { FactorBreakdownCard } from '../prediction/FactorBreakdownCard';
import { MarketBarsChart } from '../prediction/MarketBarsChart';
import { MarketComparisonCard } from '../prediction/MarketComparisonCard';
import { ScorelineHeatmap } from '../prediction/ScorelineHeatmap';
import { WhatIfControls } from '../prediction/WhatIfControls';
import { WinProbDonutChart } from '../prediction/WinProbDonutChart';

export interface MatchPredictionCardProps {
  match?: Match;
  homeTeam?: string;
  awayTeam?: string;
  leagueCode?: string;
  allMatches?: Match[];
  onExpectedGoalsReady?: (homeXg: number, awayXg: number) => void;
}

const DEFAULT_SCENARIO: WhatIfScenario = {
  neutralVenue: false,
  homeKeyMissing: false,
  awayKeyMissing: false,
  tempo: 'NORMAL',
  useMarketBlend: true,
  manualHandicapLine: null,
  manualGoalLine: null,
};

export const MatchPredictionCard: React.FC<MatchPredictionCardProps> = ({
  match,
  homeTeam,
  awayTeam,
  allMatches = [],
  onExpectedGoalsReady,
}) => {
  const resolvedHome = match?.home_team || homeTeam || 'Đội nhà';
  const resolvedAway = match?.away_team || awayTeam || 'Đội khách';

  const [xgMap, setXgMap] = useState<TeamXgMap>({});
  const [expandedMatches, setExpandedMatches] = useState<Match[]>(allMatches);
  const [matchOdds, setMatchOdds] = useState<MatchOddsRow | null>(null);
  const [scenario, setScenario] = useState<WhatIfScenario>(DEFAULT_SCENARIO);

  useEffect(() => {
    setExpandedMatches(allMatches);
  }, [allMatches]);

  useEffect(() => {
    let active = true;
    setXgMap({});
    setMatchOdds(null);

    fetchExpandedPredictionData(
      resolvedHome,
      resolvedAway,
      allMatches,
      match?.home_team_id || 0,
      match?.away_team_id || 0,
      match?.event_id
    )
      .then((data) => {
        if (!active) return;
        if (data.matches && data.matches.length > 0) {
          setExpandedMatches(data.matches);
        }
        setXgMap(data.xgMap && Object.keys(data.xgMap).length > 0 ? data.xgMap : {});
        setMatchOdds(data.matchOdds || null);
      })
      .catch(() => {
        if (active) {
          setXgMap({});
          setMatchOdds(null);
        }
      });

    return () => {
      active = false;
    };
  }, [
    resolvedHome,
    resolvedAway,
    allMatches,
    match?.home_team_id,
    match?.away_team_id,
    match?.event_id,
  ]);

  const prediction = useMemo(
    () =>
      predictMatchOutcome(resolvedHome, resolvedAway, expandedMatches, xgMap, {
        targetMatchTime: match?.match_time,
        scenario,
        odds: matchOdds,
      }),
    [resolvedHome, resolvedAway, expandedMatches, xgMap, match?.match_time, scenario, matchOdds]
  );

  const onExpectedGoalsReadyRef = useRef(onExpectedGoalsReady);
  onExpectedGoalsReadyRef.current = onExpectedGoalsReady;

  useEffect(() => {
    onExpectedGoalsReadyRef.current?.(
      prediction.homeExpectedGoals,
      prediction.awayExpectedGoals
    );
  }, [prediction.homeExpectedGoals, prediction.awayExpectedGoals]);

  const confidenceColor =
    prediction.confidence === 'Cao'
      ? '#10B981'
      : prediction.confidence === 'Trung bình'
      ? '#F59E0B'
      : '#94A3B8';

  const subtitleText = prediction.usedMarketBlend
    ? `Hybrid AI + Thị trường (${prediction.sampleMatchesUsed} trận)`
    : prediction.usedRealXg
    ? `xG thực tế + Elo động (${prediction.sampleMatchesUsed} trận)`
    : prediction.usedStatsXg
    ? `Thống kê xG + Elo động (${prediction.sampleMatchesUsed} trận)`
    : `Dixon-Coles + Elo động (${prediction.sampleMatchesUsed} trận)`;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerTextCol}>
          <Text style={styles.title}>Dự đoán Xác suất & AI</Text>
          <Text style={styles.subtitle}>{subtitleText}</Text>
        </View>
        <View style={[styles.badge, { borderColor: confidenceColor }]}>
          <Text style={[styles.badgeText, { color: confidenceColor }]}>
            {prediction.confidence} ({prediction.confidenceScore}%)
          </Text>
        </View>
      </View>

      {match && (
        <TouchableOpacity
          style={styles.shareBanner}
          activeOpacity={0.75}
          onPress={() => shareMatchPredictionReport(match, prediction)}
        >
          <AppIcon name="zap" size={13} color="#00E676" />
          <Text style={styles.shareText}>Chia sẻ Nhận định & Kèo kỳ vọng</Text>
        </TouchableOpacity>
      )}

      <WinProbDonutChart
        homeTeam={resolvedHome}
        awayTeam={resolvedAway}
        homeWinProb={prediction.homeWinProb}
        drawProb={prediction.drawProb}
        awayWinProb={prediction.awayWinProb}
        homeXg={prediction.homeExpectedGoals}
        awayXg={prediction.awayExpectedGoals}
      />

      <MarketComparisonCard
        homeTeam={resolvedHome}
        awayTeam={resolvedAway}
        fairHandicapLine={prediction.fairHandicapLine}
        fairHandicapHomeCoverProb={prediction.fairHandicapHomeCoverProb}
        fairGoalLine={prediction.fairGoalLine}
        fairGoalLineOverProb={prediction.fairGoalLineOverProb}
        marketMetrics={prediction.marketMetrics}
        useMarketBlend={Boolean(scenario.useMarketBlend)}
        onToggleMarketBlend={(val) => setScenario((prev) => ({ ...prev, useMarketBlend: val }))}
        manualHandicapLine={scenario.manualHandicapLine ?? null}
        manualGoalLine={scenario.manualGoalLine ?? null}
        onChangeManualLines={(handicap, goalLine) =>
          setScenario((prev) => ({
            ...prev,
            manualHandicapLine: handicap,
            manualGoalLine: goalLine,
          }))
        }
      />

      <MarketBarsChart
        homeTeam={resolvedHome}
        awayTeam={resolvedAway}
        homeElo={prediction.homeElo}
        awayElo={prediction.awayElo}
        over25Prob={prediction.over25Prob}
        bttsProb={prediction.bttsProb}
      />

      <FactorBreakdownCard
        homeTeam={resolvedHome}
        awayTeam={resolvedAway}
        factors={prediction.factors}
      />

      <WhatIfControls
        homeTeam={resolvedHome}
        awayTeam={resolvedAway}
        scenario={scenario}
        onChange={setScenario}
        onReset={() =>
          setScenario((prev) => ({
            ...DEFAULT_SCENARIO,
            useMarketBlend: prev.useMarketBlend,
            manualHandicapLine: prev.manualHandicapLine,
            manualGoalLine: prev.manualGoalLine,
          }))
        }
      />

      <ScorelineHeatmap
        homeTeam={resolvedHome}
        awayTeam={resolvedAway}
        homeXg={prediction.homeExpectedGoals}
        awayXg={prediction.awayExpectedGoals}
        mostLikelyScore={prediction.mostLikelyScore}
        topScores={prediction.topScores}
        insights={prediction.insights}
      />
    </View>
  );
};

export default MatchPredictionCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 14,
    marginVertical: 4,
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
    gap: 8,
  },
  headerTextCol: { flex: 1 },
  title: { color: '#F9FAFB', fontSize: 15, fontWeight: '700' },
  subtitle: { color: '#9CA3AF', fontSize: 11, marginTop: 2 },
  badge: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: '#0F172A',
  },
  badgeText: { fontSize: 11, fontWeight: '600' },
  shareBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    borderRadius: 8,
    paddingVertical: 7,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#00E67633',
  },
  shareText: { color: '#00E676', fontSize: 11.5, fontWeight: '700' },
});
