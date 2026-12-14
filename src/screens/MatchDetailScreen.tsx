import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SelectedPlayerPayload } from '../components/club/ClubSquadTab';
import { AppIcon, IconName } from '../components/common/AppIcon';
import { MatchCommentsSection } from '../components/match/MatchCommentsSection';
import { MatchEventsTab } from '../components/match/MatchEventsTab';
import { MatchLineupsTab } from '../components/match/MatchLineupsTab';
import { MatchNoteModal } from '../components/match/MatchNoteModal';
import { MatchPredictionCard } from '../components/match/MatchPredictionCard';
import { MatchScoreboard } from '../components/match/MatchScoreboard';
import { MatchStatsTab } from '../components/match/MatchStatsTab';
import { MatchTacticsTab } from '../components/match/MatchTacticsTab';
import { MatchVoteCard } from '../components/match/MatchVoteCard';
import { PostMatchAuditCard } from '../components/prediction/PostMatchAuditCard';
import { PreMatchFormH2HTab } from '../components/prediction/PreMatchFormH2HTab';
import { PreMatchPlayersTab } from '../components/prediction/PreMatchPlayersTab';
import {
  formatMatchStatusLabel,
  isCancelledOrPostponedStatus,
  isFinishedStatus,
  isLiveStatus,
} from '../constants/matchStatus';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { fetchMatchNote } from '../services/matchCommentService';
import {
  getMatchEventsFromSupabase,
  getMatchLineupsFromSupabase,
  getMatchStats,
  getMatchTeamIdentities,
} from '../services/matchDetailService';
import { Match } from '../types/football';
import { MatchEventItem, MatchStats, TeamLineup } from '../types/matchDetail';
import { MatchTeamIdentities } from '../types/tactical';

interface MatchDetailProps {
  match: Match;
  allMatches?: Match[];
  onBack: () => void;
  onSelectClub: (teamId: number, teamName: string, logoUrl?: string) => void;
  onSelectPlayer?: (player: SelectedPlayerPayload) => void;
  onRequireAuth?: () => void;
}

type DetailTab = 'STATS' | 'TACTICS' | 'EVENTS' | 'LINEUPS';
type PreMatchTab = 'PREDICTION' | 'FORM_H2H' | 'PLAYERS' | 'TACTICS';

const TABS: Array<{ key: DetailTab; label: string; icon: IconName }> = [
  { key: 'STATS', label: 'Thông số', icon: 'chart' },
  { key: 'TACTICS', label: 'Chiến thuật', icon: 'tactics' },
  { key: 'EVENTS', label: 'Diễn biến', icon: 'clock' },
  { key: 'LINEUPS', label: 'Đội hình', icon: 'jersey' },
];

const PRE_MATCH_TABS: Array<{ key: PreMatchTab; label: string; icon: IconName }> = [
  { key: 'PREDICTION', label: 'Dự đoán', icon: 'brain' },
  { key: 'FORM_H2H', label: 'Phong độ', icon: 'chart' },
  { key: 'PLAYERS', label: 'Nhân sự', icon: 'jersey' },
  { key: 'TACTICS', label: 'Chiến thuật', icon: 'tactics' },
];

export const MatchDetailScreen: React.FC<MatchDetailProps> = ({
  match,
  allMatches = [],
  onBack,
  onSelectClub,
  onSelectPlayer,
  onRequireAuth,
}) => {
  const { user } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [activeTab, setActiveTab] = useState<DetailTab>('STATS');
  const [preMatchTab, setPreMatchTab] = useState<PreMatchTab>('PREDICTION');
  const [preMatchXg, setPreMatchXg] = useState<{ home: number; away: number }>({
    home: 1.4,
    away: 1.1,
  });
  const [stats, setStats] = useState<MatchStats | null>(null);
  const handleExpectedGoalsReady = useCallback((home: number, away: number) => {
    setPreMatchXg((prev) =>
      prev.home === home && prev.away === away ? prev : { home, away }
    );
  }, []);
  const [events, setEvents] = useState<MatchEventItem[]>([]);
  const [lineups, setLineups] = useState<TeamLineup[]>([]);
  const [teamIdentities, setTeamIdentities] = useState<MatchTeamIdentities | undefined>();
  const [loading, setLoading] = useState(false);

  const [noteText, setNoteText] = useState('');
  const [noteModalOpen, setNoteModalOpen] = useState(false);

  const isFinishedOrLive = isLiveStatus(match.status) || isFinishedStatus(match.status);
  const isCancelledOrPostponed = isCancelledOrPostponedStatus(match.status);

  const matchId = String(match.event_id ?? match.id ?? '');
  const isMatchFavorited = matchId ? isFavorite('MATCH', matchId) : false;

  useEffect(() => {
    let active = true;
    setNoteText('');
    if (!user?.id || !matchId) return;
    fetchMatchNote(user.id, matchId)
      .then((rec) => {
        if (active && rec?.note) setNoteText(rec.note);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id, matchId]);

  const handleToggleMatchFavorite = () => {
    if (!matchId) return;
    toggleFavorite(
      'MATCH',
      matchId,
      `${match.home_team} vs ${match.away_team}`,
      onRequireAuth
    );
  };

  const handleOpenNote = () => {
    if (!user?.id) {
      Alert.alert(
        'Tính năng dành cho thành viên',
        'Đăng nhập để lưu ghi chú phân tích chiến thuật riêng tư cho từng trận đấu.',
        [
          { text: 'Để sau', style: 'cancel' },
          ...(onRequireAuth ? [{ text: 'Đăng nhập ngay', onPress: onRequireAuth }] : []),
        ]
      );
      return;
    }
    setNoteModalOpen(true);
  };

  const matchDate = match.match_time
    ? new Date(match.match_time).toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Ho_Chi_Minh',
      })
    : 'Chưa xếp lịch';

  useEffect(() => {
    let isMounted = true;

    setActiveTab('STATS');
    setPreMatchTab('PREDICTION');
    setStats(null);
    setEvents([]);
    setLineups([]);
    setTeamIdentities(undefined);

    if (!isFinishedOrLive) {
      setLoading(false);
      return;
    }

    setLoading(true);
    Promise.all([
      getMatchStats(match.event_id),
      getMatchEventsFromSupabase(match.event_id),
      getMatchLineupsFromSupabase(match.event_id),
      getMatchTeamIdentities(
        match.home_team_id,
        match.away_team_id,
        match.home_team,
        match.away_team
      ),
    ])
      .then(([statsData, eventsData, lineupsData, identitiesData]) => {
        if (!isMounted) return;
        setStats(statsData);
        setEvents(eventsData);
        setLineups(lineupsData);
        setTeamIdentities(identitiesData);
        setLoading(false);
      })
      .catch(() => isMounted && setLoading(false));

    return () => {
      isMounted = false;
    };
  }, [
    match.event_id,
    match.home_team_id,
    match.away_team_id,
    match.home_team,
    match.away_team,
    isFinishedOrLive,
  ]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
          <AppIcon name="back" size={18} color="#00E676" />
          <Text style={styles.backText}>Quay lại</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle} numberOfLines={1}>
          {match.league || 'Chi tiết trận đấu'}
        </Text>

        <View style={styles.headerActions}>
          {matchId ? (
            <>
              <TouchableOpacity
                style={[styles.actionPill, Boolean(noteText) && styles.noteActive]}
                onPress={handleOpenNote}
                activeOpacity={0.75}
              >
                <Text style={[styles.actionText, Boolean(noteText) && styles.noteTextActive]}>
                  {noteText ? '📝 Note' : '📝'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionPill, isMatchFavorited && styles.favBtnActive]}
                onPress={handleToggleMatchFavorite}
                activeOpacity={0.75}
              >
                <Text style={[styles.actionText, isMatchFavorited && styles.favBtnTextActive]}>
                  {isMatchFavorited ? '★' : '☆'}
                </Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <MatchScoreboard
          match={match}
          isFinishedOrLive={isFinishedOrLive}
          isCancelledOrPostponed={isCancelledOrPostponed}
          matchDate={matchDate}
          onSelectClub={onSelectClub}
          events={events}
          teamIdentities={teamIdentities}
          lineups={lineups}
          loading={loading}
        />

        {isFinishedOrLive ? (
          <>
            <View style={styles.tabBar}>
              {TABS.map((t) => {
                const isActive = activeTab === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    style={[styles.tab, isActive && styles.activeTab]}
                    onPress={() => setActiveTab(t.key)}
                  >
                    <AppIcon name={t.icon} size={13} color={isActive ? '#00E676' : '#777'} />
                    <Text style={[styles.tabText, isActive && styles.activeTabText]}>{t.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {loading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="small" color="#00E676" />
                <Text style={styles.loadingText}>Đang tải dữ liệu trận đấu...</Text>
              </View>
            ) : (
              <>
                {activeTab === 'STATS' && (
                  <>
                    <MatchStatsTab
                      stats={stats}
                      homeName={match.home_team}
                      awayName={match.away_team}
                    />
                    {isFinishedStatus(match.status) && (
                      <PostMatchAuditCard match={match} allMatches={allMatches} />
                    )}
                    <MatchVoteCard match={match} onRequireAuth={onRequireAuth} />
                    <MatchCommentsSection match={match} onRequireAuth={onRequireAuth} />
                  </>
                )}
                {activeTab === 'TACTICS' && (
                  <MatchTacticsTab
                    match={match}
                    stats={stats}
                    events={events}
                    lineups={lineups}
                    teamIdentities={teamIdentities}
                  />
                )}
                {activeTab === 'EVENTS' && <MatchEventsTab events={events} />}
                {activeTab === 'LINEUPS' && (
                  <MatchLineupsTab lineups={lineups} onSelectPlayer={onSelectPlayer} />
                )}
              </>
            )}
          </>
        ) : isCancelledOrPostponed ? (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeTitle}>
              Trận đấu đang ở trạng thái: {formatMatchStatusLabel(match.status)}
            </Text>
            <Text style={styles.noticeText}>
              Mô hình dự đoán tỷ số và dữ liệu trực tiếp tạm ẩn cho đến khi ban tổ chức cập nhật
              lịch thi đấu mới.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.tabBar}>
              {PRE_MATCH_TABS.map((t) => {
                const isActive = preMatchTab === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    style={[styles.tab, isActive && styles.activeTab]}
                    onPress={() => setPreMatchTab(t.key)}
                  >
                    <AppIcon name={t.icon} size={13} color={isActive ? '#00E676' : '#777'} />
                    <Text style={[styles.tabText, isActive && styles.activeTabText]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {preMatchTab === 'PREDICTION' && (
              <>
                <MatchPredictionCard
                  match={match}
                  allMatches={allMatches}
                  onExpectedGoalsReady={handleExpectedGoalsReady}
                />
                <MatchVoteCard match={match} onRequireAuth={onRequireAuth} />
                <MatchCommentsSection match={match} onRequireAuth={onRequireAuth} />
              </>
            )}
            {preMatchTab === 'FORM_H2H' && (
              <PreMatchFormH2HTab match={match} allMatches={allMatches} />
            )}
            {preMatchTab === 'PLAYERS' && (
              <PreMatchPlayersTab
                match={match}
                allMatches={allMatches}
                homeXg={preMatchXg.home}
                awayXg={preMatchXg.away}
                onSelectPlayer={onSelectPlayer}
              />
            )}
            {preMatchTab === 'TACTICS' && (
              <MatchTacticsTab
                match={match}
                stats={null}
                events={[]}
                lineups={[]}
                teamIdentities={teamIdentities}
              />
            )}
          </>
        )}
      </ScrollView>

      <MatchNoteModal
        visible={noteModalOpen}
        match={match}
        initialNote={noteText}
        onClose={() => setNoteModalOpen(false)}
        onSaved={setNoteText}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    backgroundColor: '#161616',
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, width: 78 },
  backText: { color: '#00E676', fontSize: 14, fontWeight: '600' },
  headerTitle: { color: '#FFF', fontSize: 15, fontWeight: '700', flex: 1, textAlign: 'center' },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: 88,
    justifyContent: 'flex-end',
  },
  actionPill: {
    backgroundColor: '#222624',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333A36',
  },
  noteActive: { backgroundColor: '#00E67622', borderColor: '#00E676' },
  favBtnActive: { backgroundColor: '#FACC1522', borderColor: '#FACC15' },
  actionText: { fontSize: 11, fontWeight: '700', color: '#CBD5E1' },
  noteTextActive: { color: '#00E676' },
  favBtnTextActive: { color: '#FACC15' },
  content: { padding: 12 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#1A1A1A',
    borderRadius: 10,
    padding: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#262626',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 7,
  },
  activeTab: { backgroundColor: '#282828' },
  tabText: { color: '#777', fontSize: 11, fontWeight: '600' },
  activeTabText: { color: '#00E676', fontWeight: '700' },
  loadingBox: { backgroundColor: '#1A1A1A', borderRadius: 12, padding: 20, alignItems: 'center' },
  loadingText: { color: '#999', marginTop: 8, fontSize: 13 },
  noticeBox: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FF525244',
  },
  noticeTitle: {
    color: '#FF5252',
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 6,
  },
  noticeText: {
    color: '#94A3B8',
    fontSize: 12.5,
    lineHeight: 18,
  },
});