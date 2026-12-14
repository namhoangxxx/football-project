import React, { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import {
    fetchPredictionLeaderboard,
    LeaderboardEntry,
} from '../../services/leaderboardService';
import { Match } from '../../types/football';

interface LeaderboardModalProps {
  visible: boolean;
  matches: Match[];
  onClose: () => void;
  onRequireAuth: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  visible,
  matches,
  onClose,
  onRequireAuth,
}) => {
  const { user } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true);
    fetchPredictionLeaderboard(matches)
      .then((rows) => {
        if (active) setEntries(rows);
      })
      .catch((err) => console.error('Lỗi tải BXH dự đoán:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible, matches]);

  const myRank = useMemo(
    () => (user?.id ? entries.find((e) => e.userId === user.id) || null : null),
    [entries, user?.id]
  );

  const top10 = useMemo(() => entries.slice(0, 10), [entries]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.headerTitle}>BXH Chuyên gia Dự đoán</Text>
              <Text style={styles.headerSub}>+3đ đúng cửa 1X2 • +1đ thưởng chuỗi thắng</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Đóng</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {user?.id ? (
              <View style={styles.myRankCard}>
                <Text style={styles.myRankTitle}>Thứ hạng của bạn</Text>
                {myRank ? (
                  <View style={styles.myRankRow}>
                    <Text style={styles.myRankPos}>#{myRank.rank}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.myRankName}>{myRank.nickname}</Text>
                      <Text style={styles.myRankMeta}>
                        Đúng {myRank.correct}/{myRank.settled} trận ({myRank.accuracy}%) • Chuỗi tốt nhất: {myRank.bestStreak}
                      </Text>
                    </View>
                    <Text style={styles.myRankPts}>{myRank.points} đ</Text>
                  </View>
                ) : (
                  <Text style={styles.myRankEmpty}>
                    Bạn chưa có lượt bình chọn nào. Hãy dự đoán kết quả các trận sắp đá để lên bảng xếp hạng!
                  </Text>
                )}
              </View>
            ) : (
              <View style={styles.guestCard}>
                <Text style={styles.guestText}>
                  Bạn đang xem với tư cách Khách. Đăng nhập để tham gia bình chọn và đua hạng cùng cộng đồng.
                </Text>
                <TouchableOpacity
                  style={styles.loginBtn}
                  onPress={() => {
                    onClose();
                    onRequireAuth();
                  }}
                >
                  <Text style={styles.loginBtnText}>Đăng nhập ghi danh</Text>
                </TouchableOpacity>
              </View>
            )}

            <Text style={styles.sectionTitle}>Top 10 Dẫn đầu</Text>

            {loading ? (
              <ActivityIndicator size="small" color="#00E676" style={{ marginVertical: 20 }} />
            ) : top10.length === 0 ? (
              <Text style={styles.emptyText}>Chưa có dữ liệu bình chọn nào.</Text>
            ) : (
              top10.map((item) => {
                const isMe = user?.id === item.userId;
                const badgeColor =
                  item.rank === 1
                    ? '#FACC15'
                    : item.rank === 2
                    ? '#CBD5E1'
                    : item.rank === 3
                    ? '#F59E0B'
                    : '#64748B';

                return (
                  <View
                    key={item.userId}
                    style={[styles.rankRow, isMe && styles.rankRowMe]}
                  >
                    <Text style={[styles.rankNum, { color: badgeColor }]}>#{item.rank}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rankName} numberOfLines={1}>
                        {item.nickname} {isMe ? '(Bạn)' : ''}
                      </Text>
                      <Text style={styles.rankSub}>
                        {item.correct}/{item.settled} trận trúng • {item.accuracy}% chính xác
                      </Text>
                    </View>
                    <Text style={styles.rankPts}>{item.points} đ</Text>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#161918',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    maxHeight: '84%',
    borderTopWidth: 1,
    borderColor: '#262C29',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#242926',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  headerSub: { color: '#94A3B8', fontSize: 11.5, marginTop: 2 },
  closeBtn: {
    backgroundColor: '#242926',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  closeBtnText: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },
  body: { padding: 16, gap: 10, paddingBottom: 32 },
  myRankCard: {
    backgroundColor: '#00E67614',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#00E67655',
    gap: 6,
  },
  myRankTitle: { color: '#00E676', fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase' },
  myRankRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  myRankPos: { color: '#00E676', fontSize: 20, fontWeight: '900' },
  myRankName: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  myRankMeta: { color: '#CBD5E1', fontSize: 11.5, marginTop: 2 },
  myRankPts: { color: '#FACC15', fontSize: 16, fontWeight: '900' },
  myRankEmpty: { color: '#CBD5E1', fontSize: 12.5, lineHeight: 18 },
  guestCard: {
    backgroundColor: '#1E2320',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#2A312D',
    gap: 10,
    alignItems: 'flex-start',
  },
  guestText: { color: '#CBD5E1', fontSize: 12.5, lineHeight: 18 },
  loginBtn: {
    backgroundColor: '#00E676',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  loginBtnText: { color: '#0A140E', fontSize: 12, fontWeight: '800' },
  sectionTitle: { color: '#E2E8F0', fontSize: 13.5, fontWeight: '700', marginTop: 4 },
  emptyText: { color: '#77837C', fontSize: 12.5, textAlign: 'center', marginTop: 12 },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#1E2320',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2A312D',
  },
  rankRowMe: { borderColor: '#00E676' },
  rankNum: { width: 32, fontSize: 14, fontWeight: '900' },
  rankName: { color: '#F8FAFC', fontSize: 13, fontWeight: '700' },
  rankSub: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
  rankPts: { color: '#FACC15', fontSize: 14, fontWeight: '800' },
});