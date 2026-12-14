import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fetchClubMatchesFromSupabase } from '../../services/footballApi';
import { evaluatePreMatchAudit } from '../../services/prediction/backtestEngine';
import { formatHandicapLabel } from '../../services/prediction/dixonColes';
import { Match } from '../../types/football';

interface PostMatchAuditCardProps {
  match: Match;
  allMatches: Match[];
}

const PICK_LABEL: Record<'HOME' | 'DRAW' | 'AWAY', string> = {
  HOME: 'Chủ thắng',
  DRAW: 'Hòa',
  AWAY: 'Khách thắng',
};

export const PostMatchAuditCard: React.FC<PostMatchAuditCardProps> = ({
  match,
  allMatches,
}) => {
  const [extraMatches, setExtraMatches] = useState<Match[]>([]);

  const mergedMatches = useMemo(() => {
    if (extraMatches.length === 0) return allMatches;
    const map = new Map<string, Match>();
    for (const m of allMatches) {
      map.set(String(m.event_id || m.id), m);
    }
    for (const m of extraMatches) {
      map.set(String(m.event_id || m.id), m);
    }
    return Array.from(map.values());
  }, [allMatches, extraMatches]);

  const audit = useMemo(
    () => evaluatePreMatchAudit(match, mergedMatches),
    [match, mergedMatches]
  );

  useEffect(() => {
    let cancelled = false;
    if (audit) return;

    const loadTeamHistory = async () => {
      const [homeHistory, awayHistory] = await Promise.all([
        fetchClubMatchesFromSupabase(Number(match.home_team_id) || 0, match.home_team),
        fetchClubMatchesFromSupabase(Number(match.away_team_id) || 0, match.away_team),
      ]);
      if (!cancelled && (homeHistory.length > 0 || awayHistory.length > 0)) {
        setExtraMatches([...homeHistory, ...awayHistory]);
      }
    };

    loadTeamHistory();
    return () => {
      cancelled = true;
    };
  }, [audit, match.event_id, match.home_team_id, match.away_team_id, match.home_team, match.away_team]);

  if (!audit) return null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Đối chiếu Dự đoán Trước Trận</Text>
        <View
          style={[
            styles.statusBadge,
            audit.isOutcomeCorrect ? styles.hitBadge : styles.missBadge,
          ]}
        >
          <Text
            style={[
              styles.statusText,
              audit.isOutcomeCorrect ? styles.hitText : styles.missText,
            ]}
          >
            {audit.isOutcomeCorrect ? 'Đúng cửa 1X2' : 'Lệch cửa 1X2'}
          </Text>
        </View>
      </View>

      <Text style={styles.rowText}>
        AI trước trận: {audit.predictedHomeWin}% / {audit.predictedDraw}% /{' '}
        {audit.predictedAwayWin}% • Chấp kỳ vọng:{' '}
        {formatHandicapLabel(audit.fairHandicapLine)}
      </Text>
      <Text style={styles.rowText}>
        Cửa sáng nhất: {PICK_LABEL[audit.predictedPick]} (Tỷ số gợi ý:{' '}
        {audit.predictedScore}) • Thực tế: {audit.actualScore} (
        {PICK_LABEL[audit.actualOutcome]})
      </Text>
      <Text style={styles.rowText}>
        Tài/Xỉu 2.5: AI dự báo Tài {audit.predictedOver25}% • Kết quả:{' '}
        {audit.actualOver25 ? 'Tài' : 'Xỉu'} (
        {audit.isOver25Correct ? 'Đúng' : 'Sai'})
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#141B26',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 4,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: { color: '#F8FAFC', fontSize: 12.5, fontWeight: '700' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, borderWidth: 1 },
  hitBadge: { backgroundColor: '#10B98122', borderColor: '#10B981' },
  missBadge: { backgroundColor: '#F59E0B22', borderColor: '#F59E0B' },
  statusText: { fontSize: 10.5, fontWeight: '700' },
  hitText: { color: '#10B981' },
  missText: { color: '#FBBF24' },
  rowText: { color: '#94A3B8', fontSize: 11.5, lineHeight: 17 },
});
