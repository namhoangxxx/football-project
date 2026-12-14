import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { computeClubSeasonSummary } from '../../services/clubStatsService';
import { Match } from '../../types/football';
import { AppIcon } from '../common/AppIcon';

interface ClubStatsTabProps {
  matches: Match[];
  teamId: number;
  teamName: string;
}

type FormOutcome = 'W' | 'D' | 'L';

interface RecentFormItem {
  key: string;
  outcome: FormOutcome;
  label: string;
  scoreText: string;
}

function normalizeTeam(name?: string): string {
  return String(name || '').trim().toLowerCase();
}

function evaluateMatchOutcome(
  match: Match,
  teamId: number,
  teamName: string
): { outcome: FormOutcome; scoreText: string } | null {
  if (match.home_score == null || match.away_score == null) return null;

  const homeScore = Number(match.home_score);
  const awayScore = Number(match.away_score);
  if (Number.isNaN(homeScore) || Number.isNaN(awayScore)) return null;

  const isHomeById = Boolean(teamId && Number(match.home_team_id) === Number(teamId));
  const isAwayById = Boolean(teamId && Number(match.away_team_id) === Number(teamId));

  const targetName = normalizeTeam(teamName);
  const isHome =
    isHomeById ||
    (!isHomeById && !isAwayById && targetName && normalizeTeam(match.home_team) === targetName);
  const isAway =
    isAwayById ||
    (!isHomeById && !isAwayById && targetName && normalizeTeam(match.away_team) === targetName);

  if (!isHome && !isAway) return null;

  const gf = isHome ? homeScore : awayScore;
  const ga = isHome ? awayScore : homeScore;

  const outcome: FormOutcome = gf > ga ? 'W' : gf < ga ? 'L' : 'D';
  return {
    outcome,
    scoreText: `${homeScore}-${awayScore}`,
  };
}

export const ClubStatsTab: React.FC<ClubStatsTabProps> = ({
  matches,
  teamId,
  teamName,
}) => {
  const sortedRecentMatches = useMemo(() => {
    return [...matches].sort(
      (a, b) => new Date(b.match_time || 0).getTime() - new Date(a.match_time || 0).getTime()
    );
  }, [matches]);

  const stats = useMemo(
    () => computeClubSeasonSummary(sortedRecentMatches, teamId, teamName),
    [sortedRecentMatches, teamId, teamName]
  );

  const last5Form = useMemo<RecentFormItem[]>(() => {
    const items: RecentFormItem[] = [];
    for (const m of sortedRecentMatches) {
      const evaluated = evaluateMatchOutcome(m, teamId, teamName);
      if (!evaluated) continue;

      const outcomeLabel =
        evaluated.outcome === 'W' ? 'Thắng' : evaluated.outcome === 'D' ? 'Hòa' : 'Thua';

      items.push({
        key: String(m.event_id || m.id || `${m.match_time}-${items.length}`),
        outcome: evaluated.outcome,
        label: outcomeLabel,
        scoreText: evaluated.scoreText,
      });

      if (items.length === 5) break;
    }
    return items;
  }, [sortedRecentMatches, teamId, teamName]);

  const winRate = stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0;
  const avgGf = stats.played > 0 ? (stats.gf / stats.played).toFixed(2) : '0.00';
  const avgGa = stats.played > 0 ? (stats.ga / stats.played).toFixed(2) : '0.00';

  if (stats.played === 0) {
    return <Text style={styles.emptyText}>Chưa có trận đấu hoàn thành để thống kê.</Text>;
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.formCard}>
        <View style={styles.formHeader}>
          <Text style={styles.cardTitle}>Phong độ {last5Form.length} trận gần nhất</Text>
          <Text style={styles.formHint}>Mới nhất → Cũ hơn</Text>
        </View>
        <View style={styles.formChipsRow}>
          {last5Form.map((item) => {
            const badgeStyle =
              item.outcome === 'W'
                ? styles.badgeWin
                : item.outcome === 'D'
                ? styles.badgeDraw
                : styles.badgeLoss;
            const textStyle =
              item.outcome === 'W'
                ? styles.badgeTextWin
                : item.outcome === 'D'
                ? styles.badgeTextDraw
                : styles.badgeTextLoss;

            return (
              <View key={item.key} style={styles.formItemBox}>
                <View style={[styles.outcomeBadge, badgeStyle]}>
                  <Text style={[styles.outcomeText, textStyle]}>{item.outcome}</Text>
                </View>
                <Text style={styles.scoreCaption}>{item.scoreText}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.kpiRow}>
        <View style={styles.kpiBox}>
          <Text style={styles.kpiVal}>{winRate}%</Text>
          <Text style={styles.kpiLabel}>Tỷ lệ thắng</Text>
        </View>
        <View style={styles.kpiBox}>
          <Text style={[styles.kpiVal, { color: '#38BDF8' }]}>{avgGf}</Text>
          <Text style={styles.kpiLabel}>Bàn thắng / trận</Text>
        </View>
        <View style={styles.kpiBox}>
          <Text style={[styles.kpiVal, { color: '#FFD600' }]}>{stats.cleanSheets}</Text>
          <Text style={styles.kpiLabel}>Giữ sạch lưới</Text>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.titleRow}>
          <AppIcon name="chart" size={15} color="#00E676" />
          <Text style={styles.cardTitle}>Tổng quan ({stats.played} trận đã đấu)</Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.label}>Thắng / Hòa / Thua</Text>
          <Text style={styles.val}>
            {stats.won}T - {stats.draw}H - {stats.lost}B
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Tổng bàn thắng / Bàn thua</Text>
          <Text style={styles.val}>
            {stats.gf} / {stats.ga} (TB thủng lưới: {avgGa})
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Thành tích Sân nhà</Text>
          <Text style={[styles.val, { color: '#00E676' }]}>{stats.homeRecord}</Text>
        </View>
        <View style={[styles.row, { borderBottomWidth: 0 }]}>
          <Text style={styles.label}>Thành tích Sân khách</Text>
          <Text style={[styles.val, { color: '#38BDF8' }]}>{stats.awayRecord}</Text>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { paddingBottom: 24 },
  emptyText: { textAlign: 'center', color: '#777', marginTop: 30, fontSize: 13 },
  formCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#262626',
  },
  formHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  formHint: { color: '#777', fontSize: 11, fontWeight: '600' },
  formChipsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  formItemBox: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#141414',
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222222',
    gap: 4,
  },
  outcomeBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeWin: { backgroundColor: 'rgba(0, 230, 118, 0.16)', borderWidth: 1, borderColor: '#00E676' },
  badgeDraw: { backgroundColor: 'rgba(148, 163, 184, 0.16)', borderWidth: 1, borderColor: '#94A3B8' },
  badgeLoss: { backgroundColor: 'rgba(255, 82, 82, 0.16)', borderWidth: 1, borderColor: '#FF5252' },
  outcomeText: { fontSize: 12, fontWeight: '800' },
  badgeTextWin: { color: '#00E676' },
  badgeTextDraw: { color: '#CBD5E1' },
  badgeTextLoss: { color: '#FF5252' },
  scoreCaption: { color: '#94A3B8', fontSize: 10.5, fontWeight: '600' },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  kpiBox: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#262626',
  },
  kpiVal: { fontSize: 18, fontWeight: '800', color: '#00E676' },
  kpiLabel: { fontSize: 10.5, color: '#888', marginTop: 3 },
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#262626',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  cardTitle: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
  },
  label: { color: '#94A3B8', fontSize: 12.5 },
  val: { color: '#F8FAFC', fontSize: 12.5, fontWeight: '700' },
});
