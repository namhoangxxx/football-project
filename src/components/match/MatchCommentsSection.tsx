import React, { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import {
    deleteMatchComment,
    fetchMatchComments,
    MatchCommentItem,
    postMatchComment,
} from '../../services/matchCommentService';
import { VotePick } from '../../services/matchVoteService';
import { Match } from '../../types/football';

interface MatchCommentsSectionProps {
  match: Match;
  onRequireAuth?: () => void;
}

const PICK_BADGE: Record<VotePick, string> = {
  HOME: 'Chọn Chủ thắng',
  DRAW: 'Chọn Hòa',
  AWAY: 'Chọn Khách thắng',
};

function formatTimeAgo(iso: string): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  return `${Math.floor(diffHour / 24)} ngày trước`;
}

export const MatchCommentsSection: React.FC<MatchCommentsSectionProps> = ({
  match,
  onRequireAuth,
}) => {
  const { user } = useAuth();
  const [comments, setComments] = useState<MatchCommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);

  const eventId = String(match.event_id ?? match.id ?? '');

  const loadComments = useCallback(async () => {
    if (!eventId) return;
    try {
      const rows = await fetchMatchComments(eventId);
      setComments(rows);
    } catch (err) {
      console.error('Lỗi tải bình luận:', err);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    setLoading(true);
    loadComments();
  }, [loadComments]);

  const handleSubmit = async () => {
    if (!user?.id || !eventId || posting) return;
    const text = draft.trim();
    if (!text) return;

    setPosting(true);
    try {
      await postMatchComment(user.id, eventId, text);
      setDraft('');
      await loadComments();
    } catch (err: any) {
      Alert.alert('Lỗi', err?.message || 'Không thể gửi bình luận.');
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = (commentId: string) => {
    if (!user?.id) return;
    Alert.alert('Xóa bình luận', 'Bạn muốn xóa bình luận này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteMatchComment(user.id, commentId);
            setComments((prev) => prev.filter((c) => c.id !== commentId));
          } catch (err: any) {
            Alert.alert('Lỗi', err?.message || 'Không thể xóa bình luận.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Góc Thảo luận ({comments.length})</Text>
        <TouchableOpacity onPress={loadComments}>
          <Text style={styles.refreshText}>Làm mới</Text>
        </TouchableOpacity>
      </View>

      {user?.id ? (
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Chia sẻ nhận định của bạn về trận đấu..."
            placeholderTextColor="#64748B"
            value={draft}
            onChangeText={setDraft}
            maxLength={300}
            multiline
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!draft.trim() || posting) && styles.sendBtnDisabled]}
            disabled={!draft.trim() || posting}
            onPress={handleSubmit}
          >
            <Text style={styles.sendBtnText}>{posting ? '...' : 'Gửi'}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.guestPrompt}
          activeOpacity={0.8}
          onPress={onRequireAuth}
        >
          <Text style={styles.guestPromptText}>
            Đăng nhập thành viên để gửi nhận định và thảo luận cùng cộng đồng →
          </Text>
        </TouchableOpacity>
      )}

      {loading ? (
        <ActivityIndicator size="small" color="#00E676" style={{ marginVertical: 10 }} />
      ) : comments.length === 0 ? (
        <Text style={styles.emptyText}>Chưa có bình luận nào. Hãy là người đầu tiên nhận định!</Text>
      ) : (
        comments.map((item) => {
          const isMine = user?.id === item.user_id;
          return (
            <View key={item.id} style={styles.commentItem}>
              <View style={styles.commentTop}>
                <Text style={styles.authorName} numberOfLines={1}>
                  {item.authorName}
                </Text>
                {item.userPick && (
                  <View style={styles.pickTag}>
                    <Text style={styles.pickTagText}>{PICK_BADGE[item.userPick]}</Text>
                  </View>
                )}
                <Text style={styles.timeText}>{formatTimeAgo(item.created_at)}</Text>
              </View>
              <Text style={styles.commentBody}>{item.content}</Text>
              {isMine && (
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(item.id)}
                >
                  <Text style={styles.deleteText}>Xóa</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })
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
    gap: 10,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#F8FAFC', fontSize: 12.5, fontWeight: '700' },
  refreshText: { color: '#00E676', fontSize: 11.5, fontWeight: '700' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#F8FAFC',
    fontSize: 12.5,
    maxHeight: 80,
    borderWidth: 1,
    borderColor: '#263244',
  },
  sendBtn: {
    backgroundColor: '#00E676',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 9,
  },
  sendBtnDisabled: { opacity: 0.45 },
  sendBtnText: { color: '#0A140E', fontSize: 12, fontWeight: '800' },
  guestPrompt: {
    backgroundColor: '#0F172A',
    padding: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#263244',
  },
  guestPromptText: { color: '#00E676', fontSize: 12, fontWeight: '600', textAlign: 'center' },
  emptyText: { color: '#64748B', fontSize: 12, textAlign: 'center', paddingVertical: 6 },
  commentItem: {
    backgroundColor: '#0F172A',
    borderRadius: 9,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 4,
  },
  commentTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  authorName: { color: '#E2E8F0', fontSize: 12, fontWeight: '700', flexShrink: 1 },
  pickTag: {
    backgroundColor: '#00E6761C',
    borderWidth: 1,
    borderColor: '#00E67666',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
  },
  pickTagText: { color: '#00E676', fontSize: 10, fontWeight: '700' },
  timeText: { color: '#64748B', fontSize: 10.5, marginLeft: 'auto' },
  commentBody: { color: '#CBD5E1', fontSize: 12.5, lineHeight: 18 },
  deleteBtn: { alignSelf: 'flex-end', marginTop: 2 },
  deleteText: { color: '#FCA5A5', fontSize: 11, fontWeight: '600' },
});