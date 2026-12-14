import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon } from '../components/common/AppIcon';
import { PlayerCompareTab } from '../components/player/PlayerCompareTab';
import { PlayerFollowButton } from '../components/player/PlayerFollowButton';
import { PlayerHeroHeader } from '../components/player/PlayerHeroHeader';
import { PlayerOverviewTab } from '../components/player/PlayerOverviewTab';
import { usePlayerAnalytics } from '../hooks/usePlayerAnalytics';
import { resolveOfficialPlayerPosition } from '../services/clubStatsService';
import { fetchAllPlayersAnalyticsPool } from '../services/playerPoolService';
import { PlayerIdSource } from '../services/playerService';
import { Match } from '../types/football';
import { PlayerAnalyticsProfile } from '../types/playerAnalytics';
import { findSimilarPlayers } from '../utils/playerInsights';
import { normalizePositionCode, PlayerPositionCode } from '../utils/playerPosition';
import { MarketValueInfo } from '../utils/playerProfileHelper';
import { sharePlayerAnalyticsReport } from '../utils/shareReport';

export interface PlayerDetailProps {
  playerId?: number | string;
  idSource?: PlayerIdSource;
  playerName: string;
  teamName: string;
  number?: number;
  pos?: string;
  photoUrl?: string;
  nationality?: string;
  age?: number;
  height?: string;
  teamLogoUrl?: string;
  dateOfBirth?: string;
  preferredFoot?: string;
  marketValue?: MarketValueInfo;
  allMatches: Match[];
  onBack: () => void;
  onRequireAuth?: () => void;
}

type PlayerTab = 'OVERVIEW' | 'COMPARE' | 'SIMILAR';

export const PlayerDetailScreen: React.FC<PlayerDetailProps> = ({
  playerId,
  idSource,
  playerName,
  teamName,
  number = 0,
  pos = 'CM',
  photoUrl,
  nationality,
  age,
  height,
  teamLogoUrl,
  dateOfBirth,
  preferredFoot,
  marketValue,
  allMatches,
  onBack,
  onRequireAuth,
}) => {
  const [activeTab, setActiveTab] = useState<PlayerTab>('OVERVIEW');
  const [compareTargetId, setCompareTargetId] = useState<string>('');
  const [realPool, setRealPool] = useState<PlayerAnalyticsProfile[]>([]);
  const [officialPos, setOfficialPos] = useState<PlayerPositionCode | null>(null);

  useEffect(() => {
    let isMounted = true;
    setOfficialPos(null);
    setCompareTargetId('');
    resolveOfficialPlayerPosition(undefined, playerName, teamName).then((resolvedPos) => {
      if (isMounted) setOfficialPos(resolvedPos);
    });
    return () => {
      isMounted = false;
    };
  }, [playerName, teamName]);

  const effectivePos = officialPos || normalizePositionCode(pos);

  const extraMeta = useMemo(
    () => ({
      photoUrl,
      nationality,
      age,
      height,
      teamLogoUrl,
      dateOfBirth,
      preferredFoot,
      marketValue,
    }),
    [
      photoUrl,
      nationality,
      age,
      height,
      teamLogoUrl,
      dateOfBirth,
      preferredFoot,
      marketValue,
    ]
  );

  const { profile, summary, loading, error, refetch } = usePlayerAnalytics({
    playerName,
    teamName,
    number,
    pos: effectivePos,
    allMatches,
    playerId,
    idSource,
    extraMeta,
  });

  const resolvedProfile: PlayerAnalyticsProfile = useMemo(
    () => ({
      ...profile,
      name: summary?.fullName || profile.name || playerName,
      pos: officialPos || normalizePositionCode(profile.pos || pos),
      number: summary?.number || profile.number || number,
      teamName: summary?.teamName || profile.teamName || teamName,
    }),
    [profile, summary, officialPos, pos, number, playerName, teamName]
  );

  useEffect(() => {
    let isMounted = true;
    fetchAllPlayersAnalyticsPool(allMatches).then((pool) => {
      if (isMounted) setRealPool(pool);
    });
    return () => {
      isMounted = false;
    };
  }, [allMatches]);

  const comparisonPool = useMemo(() => {
    const others = realPool.filter((p) => p.id !== resolvedProfile.id);
    return [resolvedProfile, ...others];
  }, [resolvedProfile, realPool]);

  const similarPlayers = useMemo(
    () => findSimilarPlayers(resolvedProfile, comparisonPool, 6),
    [resolvedProfile, comparisonPool]
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
          <AppIcon name="back" size={18} color="#00E676" />
          <Text style={styles.backText}>Quay lại</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle} numberOfLines={1}>
          Hồ sơ Cầu thủ
        </Text>

        <View style={styles.rightActions}>
          <PlayerFollowButton
            playerName={resolvedProfile.name}
            teamName={resolvedProfile.teamName}
            onRequireAuth={onRequireAuth}
          />
          <TouchableOpacity
            style={styles.shareBtn}
            activeOpacity={0.75}
            onPress={() => sharePlayerAnalyticsReport(resolvedProfile)}
          >
            <AppIcon name="zap" size={16} color="#38BDF8" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <PlayerHeroHeader
          name={resolvedProfile.name}
          teamName={resolvedProfile.teamName}
          teamLogoUrl={summary?.teamLogoUrl || teamLogoUrl}
          number={resolvedProfile.number}
          pos={resolvedProfile.pos}
          nationality={summary?.nationality || nationality}
          age={summary?.age != null ? summary.age : age}
          height={summary?.height || height}
          photoUrl={summary?.photoUrl || photoUrl}
        />

        <View style={styles.tabBar}>
          {[
            { key: 'OVERVIEW', label: 'Tổng quan' },
            { key: 'COMPARE', label: 'So sánh Radar' },
            { key: 'SIMILAR', label: 'Tương đồng' },
          ].map((t) => {
            const active = activeTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.tabBtn, active && styles.activeTabBtn]}
                onPress={() => setActiveTab(t.key as PlayerTab)}
              >
                <Text style={[styles.tabText, active && styles.activeTabText]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading && !summary ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#00E676" />
            <Text style={styles.loadingText}>Đang tải thông tin hồ sơ cầu thủ...</Text>
          </View>
        ) : error && !summary ? (
          <View style={styles.errorBox}>
            <AppIcon name="alert" size={24} color="#FF5252" />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={refetch}>
              <Text style={styles.retryText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : activeTab === 'OVERVIEW' ? (
          <PlayerOverviewTab
            profile={resolvedProfile}
            recentMatches={summary?.recentMatches}
            personalInfo={{
              nationality: summary?.nationality || nationality,
              dateOfBirth: summary?.dateOfBirth || dateOfBirth,
              age: summary?.age != null ? summary.age : age,
              height: summary?.height || height,
              preferredFoot: summary?.preferredFoot || preferredFoot,
              currentTeamName: summary?.teamName || teamName,
              currentTeamLogoUrl: summary?.teamLogoUrl || teamLogoUrl,
              marketValue: summary?.marketValue || marketValue,
            }}
          />
        ) : activeTab === 'COMPARE' ? (
          <PlayerCompareTab
            primary={resolvedProfile}
            pool={comparisonPool}
            initialOpponentId={compareTargetId}
          />
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Cầu thủ tương đồng từ dữ liệu giải ({similarPlayers.length})
            </Text>
            {similarPlayers.map((item) => (
              <TouchableOpacity
                key={item.profile.id}
                style={styles.simRow}
                activeOpacity={0.75}
                onPress={() => {
                  setCompareTargetId(item.profile.id);
                  setActiveTab('COMPARE');
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.simName}>
                    {item.profile.name} ({normalizePositionCode(item.profile.pos)})
                  </Text>
                  <Text style={styles.simSub}>
                    {item.profile.teamName} • Nổi bật: {item.sharedStrength}
                  </Text>
                </View>
                <View style={styles.simBadge}>
                  <Text style={styles.simScore}>{item.similarity}%</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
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
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { fontSize: 14, color: '#00E676', fontWeight: '600' },
  headerTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
    flex: 1,
    marginLeft: 8,
  },
  rightActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shareBtn: { padding: 4 },
  scrollContent: { padding: 12, paddingBottom: 30 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#1A1A1A',
    padding: 4,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#262626',
  },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 7 },
  activeTabBtn: { backgroundColor: '#282828' },
  tabText: { fontSize: 12, color: '#777', fontWeight: '600' },
  activeTabText: { color: '#00E676', fontWeight: '700' },
  loadingBox: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#888',
    fontSize: 13,
  },
  errorBox: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#262626',
    marginTop: 12,
  },
  errorText: {
    color: '#CBD5E1',
    fontSize: 13,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: '#222826',
    borderWidth: 1,
    borderColor: '#00E676',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: {
    color: '#00E676',
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#262626',
  },
  cardTitle: { color: '#FFF', fontSize: 14, fontWeight: '700', marginBottom: 10 },
  simRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
  },
  simName: { color: '#FFF', fontSize: 13.5, fontWeight: '700' },
  simSub: { color: '#94A3B8', fontSize: 11.5, marginTop: 2 },
  simBadge: {
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
    borderWidth: 1,
    borderColor: '#00E676',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  simScore: { color: '#00E676', fontSize: 12.5, fontWeight: '800' },
});
