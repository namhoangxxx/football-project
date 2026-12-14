import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { isFinishedStatus } from '../../constants/matchStatus';
import { UserVoteRecord, VotePick } from '../../services/matchVoteService';
import { Match } from '../../types/football';

interface ProfileVotesSectionProps {
  votes: UserVoteRecord[];
  matches: Match[];
  voteStats: {
    total: number;
    settled: number;
    correct: number;
    accuracy: number | null;
  };
  onCloseModal: () => void;
  onSelectMatch?: (match: Match) => void;
}

function getPickLabel(pick: VotePick, match?: Match): string {
  if (pick === 'HOME') {
    return match?.home_team ? `Chủ nhà (${match.home_team})` : 'Đội nhà thắng (HOME)';
  }
  if (pick === 'AWAY') {
    return match?.away_team ? `Đội khách (${match.away_team})` : 'Đội khách thắng (AWAY)';
  }
  return 'Hòa (DRAW)';
}

export const ProfileVotesSection: React.FC<ProfileVotesSectionProps> = ({
  votes,
  matches,
  voteStats,
  onCloseModal,
  onSelectMatch,
}) => {
  const [expanded, setExpanded] = useState(false);

  const matchLookup = useMemo(() => {
    const map = new Map<string, Match>();
    for (const m of matches) {
      const key = String(m.event_id ?? m.id ?? '');
      if (key) map.set(key, m);
    }
    return map;
  }, [matches]);

  const voteItems = useMemo(() => {
    return (votes || []).map((v, idx) => {
      const key = String(v.event_id ?? '');
      const matched = key ? matchLookup.get(key) : undefined;
      const isFinished =
        Boolean(matched) &&
        isFinishedStatus(matched!.status) &&
        matched!.home_score != null &&
        matched!.away_score != null;

      let statusText = 'Đang chờ kết quả';
      let statusColor = '#FACC15';

      if (isFinished && matched) {
        const h = Number(matched.home_score);
        const a = Number(matched.away_score);
        const actual: VotePick = h > a ? 'HOME' : h < a ? 'AWAY' : 'DRAW';
        if (v.pick === actual) {
          statusText = 'Đoán trúng (+3đ)';
          statusColor = '#00E676';
        } else {
          statusText = 'Chưa trúng';
          statusColor = '#FF5252';
        }
      }

      return {
        id: `${key}-${idx}`,
        pick: v.pick,
        pickLabel: getPickLabel(v.pick, matched),
        matchObj: matched,
        matchTitle: matched
          ? `${matched.home_team} vs ${matched.away_team}`
          : `Trận #${key || idx + 1}`,
        scoreText:
          matched && matched.home_score != null && matched.away_score != null
            ? `${matched.home_score} - ${matched.away_score}`
            : 'Chưa đá',
        statusText,
        statusColor,
      };
    });
  }, [votes, matchLookup]);

  return (
    <View style={styles.wrapper}>
      <TouchableOpacity
        style={styles.headerRow}
        activeOpacity={0.75}
        onPress={() => setExpanded((prev) => !prev)}
      >
        <Text style={styles.sectionTitle}>Thành tích Bình chọn Dự đoán</Text>
        <Text style={styles.toggleText}>
          {expanded ? 'Ẩn chi tiết ▲' : `Xem ${voteItems.length} trận ▼`}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.statsRow}
        activeOpacity={0.8}
        onPress={() => setExpanded((prev) => !prev)}
      >
        <View style={styles.statBox}>
          <Text style={styles.statVal}>{voteStats.total}</Text>
          <Text style={styles.statLbl}>Đã bình chọn</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statVal}>
            {voteStats.correct}/{voteStats.settled}
          </Text>
          <Text style={styles.statLbl}>Đoán trúng</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={[styles.statVal, { color: '#00E676' }]}>
            {voteStats.accuracy !== null ? `${voteStats.accuracy}%` : '—'}
          </Text>
          <Text style={styles.statLbl}>Tỷ lệ chuẩn</Text>
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.listBox}>
          {voteItems.length === 0 ? (
            <Text style={styles.emptyText}>Bạn chưa bình chọn trận đấu nào.</Text>
          ) : (
            voteItems.map((item) => {
              const canOpenMatch = Boolean(item.matchObj && onSelectMatch);
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.voteCard, !canOpenMatch && styles.voteCardDisabled]}
                  activeOpacity={canOpenMatch ? 0.75 : 1}
                  onPress={() => {
                    if (item.matchObj && onSelectMatch) {
                      onCloseModal();
                      onSelectMatch(item.matchObj);
                    }
                  }}
                >
                  <View style={styles.voteTopRow}>
                    <Text style={styles.matchTitle} numberOfLines={1}>
                      {item.matchTitle}
                    </Text>
                    <Text style={[styles.statusBadge, { color: item.statusColor }]}>
                      {item.statusText}
                    </Text>
                  </View>

                  <View style={styles.voteBottomRow}>
                    <Text style={styles.pickText}>Chọn: {item.pickLabel}</Text>
                    <Text style={styles.scoreText}>Tỷ số: {item.scoreText}</Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { gap: 8 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: { color: '#E2E8F0', fontSize: 13.5, fontWeight: '700' },
  toggleText: { color: '#00E676', fontSize: 11.5, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 10 },
  statBox: {
    flex: 1,
    backgroundColor: '#1E2320',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A312D',
  },
  statVal: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  statLbl: { color: '#94A3B8', fontSize: 11, marginTop: 2, fontWeight: '600' },
  listBox: { gap: 8, marginTop: 2 },
  emptyText: { color: '#77837C', fontSize: 12.5, lineHeight: 18 },
  voteCard: {
    backgroundColor: '#1E2320',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#2A312D',
    gap: 5,
  },
  voteCardDisabled: { opacity: 0.8 },
  voteTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  matchTitle: { color: '#F8FAFC', fontSize: 12.5, fontWeight: '700', flex: 1 },
  statusBadge: { fontSize: 11, fontWeight: '800' },
  voteBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pickText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  scoreText: { color: '#94A3B8', fontSize: 11.5, fontWeight: '600' },
});