import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { isFinishedStatus } from '../../constants/matchStatus';
import { computeModelTrackRecord } from '../../services/prediction/backtestEngine';
import { computeEloTrajectory, computeRestDays } from '../../services/prediction/eloModel';
import { Match } from '../../types/football';
import { isSameClubName } from '../../utils/textNormalize';
import { EloSparklineCard } from './EloSparklineCard';

interface PreMatchFormH2HTabProps {
  match: Match;
  allMatches: Match[];
}

function getRecentForm(teamName: string, allMatches: Match[], limit = 5) {
  return allMatches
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
    })
    .slice(0, limit)
    .map((m) => {
      const isHome = isSameClubName(m.home_team, teamName);
      const gf = Number(isHome ? m.home_score : m.away_score) || 0;
      const ga = Number(isHome ? m.away_score : m.home_score) || 0;
      const res: 'W' | 'D' | 'L' = gf > ga ? 'W' : gf < ga ? 'L' : 'D';
      const opp = isHome ? m.away_team : m.home_team;
      return { id: String(m.event_id), res, score: `${gf}-${ga}`, opp };
    });
}

function getH2HMatches(homeTeam: string, awayTeam: string, allMatches: Match[]) {
  return allMatches
    .filter(
      (m) =>
        isFinishedStatus(m.status) &&
        m.home_score != null &&
        m.away_score != null &&
        ((isSameClubName(m.home_team, homeTeam) && isSameClubName(m.away_team, awayTeam)) ||
          (isSameClubName(m.home_team, awayTeam) && isSameClubName(m.away_team, homeTeam)))
    )
    .slice()
    .sort((a, b) => {
      const ta = a.match_time ? new Date(a.match_time).getTime() : 0;
      const tb = b.match_time ? new Date(b.match_time).getTime() : 0;
      return tb - ta;
    })
    .slice(0, 6);
}

const BADGE_LABEL: Record<'W' | 'D' | 'L', string> = { W: 'T', D: 'H', L: 'B' };

export const PreMatchFormH2HTab: React.FC<PreMatchFormH2HTabProps> = ({
  match,
  allMatches,
}) => {
  const homeSeries = useMemo(
    () => computeEloTrajectory(match.home_team, allMatches, 8),
    [match.home_team, allMatches]
  );
  const awaySeries = useMemo(
    () => computeEloTrajectory(match.away_team, allMatches, 8),
    [match.away_team, allMatches]
  );

  const homeForm = useMemo(
    () => getRecentForm(match.home_team, allMatches, 5),
    [match.home_team, allMatches]
  );
  const awayForm = useMemo(
    () => getRecentForm(match.away_team, allMatches, 5),
    [match.away_team, allMatches]
  );

  const homeRest = useMemo(
    () => computeRestDays(match.home_team, match.match_time, allMatches),
    [match.home_team, match.match_time, allMatches]
  );
  const awayRest = useMemo(
    () => computeRestDays(match.away_team, match.match_time, allMatches),
    [match.away_team, match.match_time, allMatches]
  );

  const h2hMatches = useMemo(
    () => getH2HMatches(match.home_team, match.away_team, allMatches),
    [match.home_team, match.away_team, allMatches]
  );

  const trackRecord = useMemo(
    () => computeModelTrackRecord(allMatches, 45),
    [allMatches]
  );

  const renderFormSide = (
    teamName: string,
    form: ReturnType<typeof getRecentForm>,
    restDays: number | null
  ) => (
    <View style={styles.formTeamCol}>
      <Text style={styles.teamHeading} numberOfLines={1}>
        {teamName}
      </Text>
      <Text style={styles.restText}>
        {restDays != null ? `Nghỉ ${restDays} ngày trước trận` : 'Chưa rõ lịch nghỉ'}
      </Text>
      <View style={styles.badgesRow}>
        {form.length === 0 ? (
          <Text style={styles.emptySmall}>Chưa có trận mẫu</Text>
        ) : (
          form.map((f) => (
            <View
              key={f.id}
              style={[
                styles.resBadge,
                f.res === 'W' ? styles.winBg : f.res === 'D' ? styles.drawBg : styles.lossBg,
              ]}
            >
              <Text style={styles.resText}>{BADGE_LABEL[f.res]}</Text>
            </View>
          ))
        )}
      </View>
      {form.slice(0, 3).map((f) => (
        <Text key={`d-${f.id}`} style={styles.recentLine} numberOfLines={1}>
          {f.score} vs {f.opp}
        </Text>
      ))}
    </View>
  );

  return (
    <View>
      <EloSparklineCard
        homeTeam={match.home_team}
        awayTeam={match.away_team}
        homeSeries={homeSeries}
        awaySeries={awaySeries}
      />

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Phong độ 5 trận & Thể lực</Text>
        <View style={styles.twoCol}>
          {renderFormSide(match.home_team, homeForm, homeRest)}
          {renderFormSide(match.away_team, awayForm, awayRest)}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Đối đầu Trực tiếp (H2H)</Text>
        {h2hMatches.length === 0 ? (
          <Text style={styles.emptySmall}>
            Chưa có trận đối đầu trong dữ liệu mùa giải hiện tại.
          </Text>
        ) : (
          h2hMatches.map((m) => {
            const dateStr = m.match_time
              ? new Date(m.match_time).toLocaleDateString('vi-VN', {
                  day: '2-digit',
                  month: '2-digit',
                })
              : '';
            return (
              <View key={String(m.event_id)} style={styles.h2hRow}>
                <Text style={styles.h2hDate}>{dateStr}</Text>
                <Text style={styles.h2hTeams} numberOfLines={1}>
                  {m.home_team} {m.home_score} - {m.away_score} {m.away_team}
                </Text>
              </View>
            );
          })
        )}
      </View>

      {trackRecord.totalEvaluated > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Hiệu suất Backtest AI ({trackRecord.totalEvaluated} trận gần nhất)
          </Text>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{trackRecord.outcomeAccuracy}%</Text>
              <Text style={styles.statLbl}>Đúng cửa 1X2</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{trackRecord.over25Accuracy}%</Text>
              <Text style={styles.statLbl}>Đúng Tài/Xỉu 2.5</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{trackRecord.brierScore}</Text>
              <Text style={styles.statLbl}>Brier Score</Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  cardTitle: { color: '#F9FAFB', fontSize: 13.5, fontWeight: '700', marginBottom: 10 },
  twoCol: { flexDirection: 'row', gap: 12 },
  formTeamCol: { flex: 1, backgroundColor: '#0F172A', borderRadius: 10, padding: 10 },
  teamHeading: { color: '#F8FAFC', fontSize: 12.5, fontWeight: '700' },
  restText: { color: '#38BDF8', fontSize: 10.5, fontWeight: '600', marginTop: 2, marginBottom: 8 },
  badgesRow: { flexDirection: 'row', gap: 5, marginBottom: 8 },
  resBadge: { width: 22, height: 22, borderRadius: 6, justifyContent: 'center', alignItems: 'center' },
  winBg: { backgroundColor: '#10B981' },
  drawBg: { backgroundColor: '#F59E0B' },
  lossBg: { backgroundColor: '#EF4444' },
  resText: { color: '#0F172A', fontSize: 11, fontWeight: '800' },
  recentLine: { color: '#94A3B8', fontSize: 10.5, marginTop: 2 },
  emptySmall: { color: '#64748B', fontSize: 11.5 },
  h2hRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  h2hDate: { color: '#64748B', fontSize: 11, width: 42 },
  h2hTeams: { color: '#E2E8F0', fontSize: 12, fontWeight: '600', flex: 1 },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statVal: { color: '#00E676', fontSize: 15, fontWeight: '800' },
  statLbl: { color: '#94A3B8', fontSize: 10.5, marginTop: 2 },
});
