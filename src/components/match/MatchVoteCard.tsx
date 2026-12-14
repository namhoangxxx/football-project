import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { isFinishedStatus, isUpcomingStatus } from '../../constants/matchStatus';
import { useAuth } from '../../context/AuthContext';
import {
    fetchMatchVoteSummary,
    MatchVoteSummary,
    removeMatchVote,
    submitMatchVote,
    VotePick,
} from '../../services/matchVoteService';
import { Match } from '../../types/football';

interface MatchVoteCardProps {
  match: Match;
  onRequireAuth?: () => void;
}

const EMPTY_SUMMARY: MatchVoteSummary = {
  homeCount: 0,
  drawCount: 0,
  awayCount: 0,
  total: 0,
  homePct: 0,
  drawPct: 0,
  awayPct: 0,
  userPick: null,
};

function recomputeSummary(
  homeCount: number,
  drawCount: number,
  awayCount: number,
  userPick: VotePick | null
): MatchVoteSummary {
  const total = homeCount + drawCount + awayCount;
  if (total === 0) {
    return { ...EMPTY_SUMMARY, userPick };
  }
  const homePct = Math.round((homeCount / total) * 100);
  const drawPct = Math.round((drawCount / total) * 100);
  const awayPct = Math.max(0, 100 - homePct - drawPct);
  return { homeCount, drawCount, awayCount, total, homePct, drawPct, awayPct, userPick };
}

export const MatchVoteCard: React.FC<MatchVoteCardProps> = ({ match, onRequireAuth }) => {
  const { user } = useAuth();
  const [summary, setSummary] = useState<MatchVoteSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const eventId = String(match.event_id ?? match.id ?? '');
  const canVote = isUpcomingStatus(match.status);
  const isFinished = isFinishedStatus(match.status);

  const loadVotes = useCallback(async () => {
    if (!eventId) return;
    try {
      const data = await fetchMatchVoteSummary(eventId, user?.id);
      setSummary(data);
    } catch (err) {
      console.error('Lỗi tải bình chọn trận đấu:', err);
    } finally {
      setLoading(false);
    }
  }, [eventId, user?.id]);

  useEffect(() => {
    setLoading(true);
    loadVotes();
  }, [loadVotes]);

  const handleSelectPick = async (pick: VotePick) => {
    if (!canVote || submitting || !eventId) return;

    if (!user?.id) {
      Alert.alert(
        'Tính năng dành cho thành viên',
        'Đăng nhập để tham gia bình chọn kết quả trận đấu và lưu lịch sử dự đoán cá nhân.',
        [
          { text: 'Để sau', style: 'cancel' },
          ...(onRequireAuth ? [{ text: 'Đăng nhập ngay', onPress: onRequireAuth }] : []),
        ]
      );
      return;
    }

    const prev = summary;
    let { homeCount, drawCount, awayCount } = prev;
    if (prev.userPick === 'HOME') homeCount = Math.max(0, homeCount - 1);
    if (prev.userPick === 'DRAW') drawCount = Math.max(0, drawCount - 1);
    if (prev.userPick === 'AWAY') awayCount = Math.max(0, awayCount - 1);

    const isToggleOff = prev.userPick === pick;
    const nextPick: VotePick | null = isToggleOff ? null : pick;
    if (nextPick === 'HOME') homeCount += 1;
    if (nextPick === 'DRAW') drawCount += 1;
    if (nextPick === 'AWAY') awayCount += 1;

    setSummary(recomputeSummary(homeCount, drawCount, awayCount, nextPick));
    setSubmitting(true);

    try {
      if (isToggleOff) {
        await removeMatchVote(user.id, eventId);
      } else {
        await submitMatchVote(user.id, eventId, pick);
      }
    } catch (err: any) {
      setSummary(prev);
      Alert.alert('Lỗi', err?.message || 'Không thể lưu bình chọn.');
    } finally {
      setSubmitting(false);
    }
  };

  let actualSide: VotePick | null = null;
  if (isFinished && match.home_score != null && match.away_score != null) {
    const h = Number(match.home_score);
    const a = Number(match.away_score);
    actualSide = h > a ? 'HOME' : h < a ? 'AWAY' : 'DRAW';
  }

  const options: Array<{ key: VotePick; label: string; pct: number; count: number }> = [
    { key: 'HOME', label: 'Chủ thắng', pct: summary.homePct, count: summary.homeCount },
    { key: 'DRAW', label: 'Hòa', pct: summary.drawPct, count: summary.drawCount },
    { key: 'AWAY', label: 'Khách thắng', pct: summary.awayPct, count: summary.awayCount },
  ];

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Bình chọn Cộng đồng (1X2)</Text>
        <Text style={styles.subBadge}>
          {summary.total > 0 ? `${summary.total} lượt` : canVote ? 'Mở bình chọn' : 'Đã khóa'}
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator size="small" color="#00E676" style={{ marginVertical: 10 }} />
      ) : (
        <>
          <View style={styles.optionsRow}>
            {options.map((opt) => {
              const selected = summary.userPick === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[
                    styles.optionBtn,
                    selected && styles.optionBtnSelected,
                    !canVote && styles.optionBtnLocked,
                  ]}
                  activeOpacity={canVote ? 0.75 : 1}
                  onPress={() => handleSelectPick(opt.key)}
                >
                  <Text
                    style={[styles.optionLabel, selected && styles.optionLabelSelected]}
                    numberOfLines={1}
                  >
                    {opt.label}
                  </Text>
                  <Text style={[styles.optionPct, selected && styles.optionPctSelected]}>
                    {summary.total > 0 ? `${opt.pct}%` : '—'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {summary.total > 0 && (
            <View style={styles.progressTrack}>
              {summary.homePct > 0 && (
                <View style={[styles.barHome, { flex: summary.homePct }]} />
              )}
              {summary.drawPct > 0 && (
                <View style={[styles.barDraw, { flex: summary.drawPct }]} />
              )}
              {summary.awayPct > 0 && (
                <View style={[styles.barAway, { flex: summary.awayPct }]} />
              )}
            </View>
          )}

          {summary.userPick && actualSide ? (
            <Text
              style={[
                styles.resultNote,
                summary.userPick === actualSide ? styles.hitText : styles.missText,
              ]}
            >
              {summary.userPick === actualSide
                ? '✓ Bạn đã bình chọn trúng cửa trận này!'
                : '• Lựa chọn của bạn chưa trùng kết quả thực tế.'}
            </Text>
          ) : (
            <Text style={styles.helperText}>
              {!canVote
                ? 'Bình chọn đã đóng khi trận đấu bắt đầu.'
                : summary.userPick
                ? 'Bạn đã bình chọn • Bấm lại vào lựa chọn để hủy hoặc đổi cửa.'
                : 'Chọn dự đoán của bạn trước giờ bóng lăn.'}
            </Text>
          )}
        </>
      )}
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
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { color: '#F8FAFC', fontSize: 12.5, fontWeight: '700' },
  subBadge: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#00E676',
    backgroundColor: '#00E67618',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  optionsRow: { flexDirection: 'row', gap: 8 },
  optionBtn: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderRadius: 9,
    paddingVertical: 9,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#263244',
    gap: 2,
  },
  optionBtnSelected: {
    backgroundColor: '#00E6761E',
    borderColor: '#00E676',
  },
  optionBtnLocked: { opacity: 0.9 },
  optionLabel: { color: '#94A3B8', fontSize: 11, fontWeight: '600' },
  optionLabelSelected: { color: '#F8FAFC', fontWeight: '700' },
  optionPct: { color: '#E2E8F0', fontSize: 14, fontWeight: '800' },
  optionPctSelected: { color: '#00E676' },
  progressTrack: {
    flexDirection: 'row',
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    gap: 2,
  },
  barHome: { backgroundColor: '#00E676' },
  barDraw: { backgroundColor: '#64748B' },
  barAway: { backgroundColor: '#38BDF8' },
  helperText: { color: '#64748B', fontSize: 11 },
  resultNote: { fontSize: 11.5, fontWeight: '700' },
  hitText: { color: '#10B981' },
  missText: { color: '#FBBF24' },
});