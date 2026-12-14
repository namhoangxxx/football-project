import React, { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { LEAGUE_FILTERS } from '../../constants/leagues';
import { isFinishedStatus } from '../../constants/matchStatus';
import { useAuth } from '../../context/AuthContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useUserProfile } from '../../context/UserProfileContext';
import { FavoriteRecord } from '../../services/favoritesService';
import { fetchAllUserNotes, MatchNoteRecord } from '../../services/matchCommentService';
import { fetchUserVoteHistory, UserVoteRecord, VotePick } from '../../services/matchVoteService';
import { Match } from '../../types/football';
import { SelectedPlayerPayload } from '../club/ClubSquadTab';

interface ProfileModalProps {
  visible: boolean;
  matches: Match[];
  onClose: () => void;
  onSelectClub: (teamId: number, teamName: string) => void;
  onSelectPlayer?: (player: SelectedPlayerPayload) => void;
}

function parseFollowedPlayer(pl: FavoriteRecord): { name: string; teamName: string } {
  const rawName = (pl.item_name || '').trim();
  const [idNamePart = '', idTeamPart = ''] = String(pl.item_id || '').split('::');

  if (rawName) {
    const lastOpen = rawName.lastIndexOf('(');
    if (lastOpen > 0 && rawName.endsWith(')')) {
      const parsedName = rawName.slice(0, lastOpen).trim();
      const parsedTeam = rawName.slice(lastOpen + 1, -1).trim();
      if (parsedName) {
        return { name: parsedName, teamName: parsedTeam };
      }
    }
    return {
      name: rawName,
      teamName: idTeamPart.trim(),
    };
  }

  return {
    name: idNamePart.trim() || 'Cầu thủ',
    teamName: idTeamPart.trim(),
  };
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  visible,
  matches,
  onClose,
  onSelectClub,
  onSelectPlayer,
}) => {
  const { user, signOut } = useAuth();
  const { favorites, toggleFavorite } = useFavorites();
  const { profile, displayName, defaultLeague, updateProfile } = useUserProfile();

  const [nicknameInput, setNicknameInput] = useState('');
  const [leagueInput, setLeagueInput] = useState('ALL');
  const [savingProfile, setSavingProfile] = useState(false);

  const [votes, setVotes] = useState<UserVoteRecord[]>([]);
  const [notes, setNotes] = useState<MatchNoteRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setNicknameInput(profile?.nickname || displayName);
    setLeagueInput(defaultLeague);
  }, [visible, profile?.nickname, displayName, defaultLeague]);

  useEffect(() => {
    if (!visible || !user?.id) return;
    let active = true;
    setLoadingData(true);
    Promise.all([fetchUserVoteHistory(user.id), fetchAllUserNotes(user.id)])
      .then(([voteRows, noteRows]) => {
        if (!active) return;
        setVotes(voteRows);
        setNotes(noteRows);
      })
      .catch((err) => console.error('Lỗi tải dữ liệu thành viên:', err))
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, [visible, user?.id]);

  const followedClubs = useMemo(
    () => favorites.filter((f) => f.item_type === 'CLUB'),
    [favorites]
  );
  const followedPlayers = useMemo(
    () => favorites.filter((f) => f.item_type === 'PLAYER'),
    [favorites]
  );
  const savedMatchCount = useMemo(
    () => favorites.filter((f) => f.item_type === 'MATCH').length,
    [favorites]
  );

  const voteStats = useMemo(() => {
    const matchMap = new Map<string, Match>();
    for (const m of matches) {
      matchMap.set(String(m.event_id ?? m.id ?? ''), m);
    }
    let settled = 0;
    let correct = 0;
    for (const v of votes) {
      const m = matchMap.get(String(v.event_id));
      if (!m || !isFinishedStatus(m.status) || m.home_score == null || m.away_score == null) {
        continue;
      }
      const h = Number(m.home_score);
      const a = Number(m.away_score);
      const actual: VotePick = h > a ? 'HOME' : h < a ? 'AWAY' : 'DRAW';
      settled += 1;
      if (v.pick === actual) correct += 1;
    }
    const accuracy = settled > 0 ? Math.round((correct / settled) * 100) : null;
    return { total: votes.length, settled, correct, accuracy };
  }, [votes, matches]);

  const handleSaveSettings = async () => {
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      await updateProfile(nicknameInput, leagueInput);
      Alert.alert('Đã lưu', 'Cập nhật biệt danh và giải đấu mặc định thành công.');
    } catch (err: any) {
      Alert.alert('Lỗi', err?.message || 'Không thể lưu cài đặt.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Đăng xuất', `Bạn muốn đăng xuất khỏi ${user?.email}?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: () => {
          onClose();
          signOut();
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.headerTitle}>{displayName}</Text>
              <Text style={styles.headerSub} numberOfLines={1}>
                {user?.email}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Đóng</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            <Text style={styles.sectionTitle}>Cá nhân hóa Tài khoản</Text>
            <View style={styles.settingsBox}>
              <Text style={styles.fieldLabel}>Biệt danh hiển thị (BXH & Bình luận)</Text>
              <TextInput
                style={styles.nickInput}
                value={nicknameInput}
                onChangeText={setNicknameInput}
                placeholder="Nhập biệt danh..."
                placeholderTextColor="#64748B"
                maxLength={24}
              />

              <Text style={styles.fieldLabel}>Giải đấu lọc mặc định khi mở app</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {LEAGUE_FILTERS.map((lg) => {
                  const active = leagueInput === lg.key;
                  return (
                    <TouchableOpacity
                      key={lg.key}
                      style={[styles.leaguePill, active && styles.leaguePillActive]}
                      onPress={() => setLeagueInput(lg.key)}
                    >
                      <Text
                        style={[
                          styles.leaguePillText,
                          active && styles.leaguePillTextActive,
                        ]}
                      >
                        {lg.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <TouchableOpacity
                style={styles.saveSettingsBtn}
                disabled={savingProfile}
                onPress={handleSaveSettings}
              >
                <Text style={styles.saveSettingsText}>
                  {savingProfile ? 'Đang lưu...' : 'Lưu cài đặt'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>Thành tích Bình chọn Dự đoán</Text>
            {loadingData ? (
              <ActivityIndicator size="small" color="#00E676" style={{ marginVertical: 10 }} />
            ) : (
              <View style={styles.statsRow}>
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
              </View>
            )}

            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>
                CLB đang theo dõi ({followedClubs.length})
              </Text>
              <Text style={styles.savedMatchTag}>
                {savedMatchCount} trận • {notes.length} ghi chú
              </Text>
            </View>

            {followedClubs.length === 0 ? (
              <Text style={styles.emptyText}>
                Chưa theo dõi CLB nào. Vào hồ sơ CLB và bấm "☆ Theo dõi".
              </Text>
            ) : (
              followedClubs.map((club) => (
                <View key={club.id} style={styles.itemRow}>
                  <TouchableOpacity
                    style={{ flex: 1, marginRight: 10 }}
                    activeOpacity={0.75}
                    onPress={() => {
                      const numericId = Number(club.item_id);
                      if (numericId) {
                        onClose();
                        onSelectClub(numericId, club.item_name || 'Câu lạc bộ');
                      }
                    }}
                  >
                    <Text style={styles.itemNameText} numberOfLines={1}>
                      ★ {club.item_name || `CLB #${club.item_id}`}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.removeBtn}
                    onPress={() =>
                      toggleFavorite('CLUB', club.item_id, club.item_name || undefined)
                    }
                  >
                    <Text style={styles.removeText}>Bỏ</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}

            {followedPlayers.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>
                  Cầu thủ đang theo dõi ({followedPlayers.length})
                </Text>
                {followedPlayers.map((pl) => {
                  const parsed = parseFollowedPlayer(pl);
                  return (
                    <View key={pl.id} style={styles.itemRow}>
                      <TouchableOpacity
                        style={{ flex: 1, marginRight: 10 }}
                        activeOpacity={0.75}
                        onPress={() => {
                          if (!onSelectPlayer) return;
                          onClose();
                          onSelectPlayer({
                            id: 0,
                            name: parsed.name,
                            teamName: parsed.teamName,
                            number: 0,
                            pos: 'CM',
                          });
                        }}
                      >
                        <Text style={styles.itemNameText} numberOfLines={1}>
                          ★ {pl.item_name || pl.item_id}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.removeBtn}
                        onPress={() =>
                          toggleFavorite('PLAYER', pl.item_id, pl.item_name || undefined)
                        }
                      >
                        <Text style={styles.removeText}>Bỏ</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </>
            )}

            <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
              <Text style={styles.signOutText}>Đăng xuất khỏi tài khoản</Text>
            </TouchableOpacity>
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
    maxHeight: '88%',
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
  headerSub: { color: '#00E676', fontSize: 12, fontWeight: '600', marginTop: 2 },
  closeBtn: {
    backgroundColor: '#242926',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  closeBtnText: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },
  body: { padding: 16, gap: 11, paddingBottom: 32 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: { color: '#E2E8F0', fontSize: 13.5, fontWeight: '700' },
  savedMatchTag: { color: '#FACC15', fontSize: 11.5, fontWeight: '700' },
  settingsBox: {
    backgroundColor: '#1E2320',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#2A312D',
    gap: 8,
  },
  fieldLabel: { color: '#94A3B8', fontSize: 11.5, fontWeight: '600' },
  nickInput: {
    backgroundColor: '#121514',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    color: '#FFFFFF',
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#2E3631',
  },
  leaguePill: {
    backgroundColor: '#121514',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#2E3631',
  },
  leaguePillActive: { backgroundColor: '#00E676', borderColor: '#00E676' },
  leaguePillText: { color: '#94A3B8', fontSize: 11, fontWeight: '600' },
  leaguePillTextActive: { color: '#0A140E', fontWeight: '800' },
  saveSettingsBtn: {
    backgroundColor: '#00E676',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 2,
  },
  saveSettingsText: { color: '#0A140E', fontSize: 12.5, fontWeight: '800' },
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
  emptyText: { color: '#77837C', fontSize: 12.5, lineHeight: 18 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1E2320',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2A312D',
  },
  itemNameText: { color: '#F8FAFC', fontSize: 13, fontWeight: '700' },
  removeBtn: {
    backgroundColor: '#292121',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#472B2B',
  },
  removeText: { color: '#FCA5A5', fontSize: 11, fontWeight: '700' },
  signOutBtn: {
    marginTop: 10,
    backgroundColor: '#2A1818',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FF525244',
  },
  signOutText: { color: '#FCA5A5', fontSize: 13, fontWeight: '700' },
});