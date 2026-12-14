import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { fetchAllPlayersAnalyticsPool } from '../../services/playerPoolService';
import { Match } from '../../types/football';
import { PlayerAnalyticsProfile } from '../../types/playerAnalytics';
import { GoalscorerCandidate } from '../../types/prediction';
import { normalizePositionCode } from '../../utils/playerPosition';
import { isSameClubName } from '../../utils/textNormalize';
import { SelectedPlayerPayload } from '../club/ClubSquadTab';

interface PreMatchPlayersTabProps {
  match: Match;
  allMatches: Match[];
  homeXg: number;
  awayXg: number;
  onSelectPlayer?: (player: SelectedPlayerPayload) => void;
}

function buildGoalscorerWatch(
  pool: PlayerAnalyticsProfile[],
  teamName: string,
  teamSide: 'HOME' | 'AWAY',
  teamXg: number
): GoalscorerCandidate[] {
  const squad = pool.filter(
    (p) => isSameClubName(p.teamName, teamName) && p.pos !== 'GK' && p.appearances > 0
  );
  if (squad.length === 0) return [];

  const totalRate = squad.reduce((s, p) => s + (p.goals + 0.25 * p.assists) / Math.max(1, p.appearances), 0) || 1;

  return squad
    .map((p) => {
      const playerRate = (p.goals + 0.25 * p.assists) / Math.max(1, p.appearances);
      const share = playerRate / totalRate;
      const expectedGoals = Math.max(0.03, teamXg * share * 1.15);
      const probPct = Math.min(72, Math.max(4, Math.round((1 - Math.exp(-expectedGoals)) * 100)));
      return {
        id: p.id,
        name: p.name,
        teamSide,
        teamName: p.teamName,
        pos: p.pos,
        goals: p.goals,
        assists: p.assists,
        appearances: p.appearances,
        goalProb: probPct,
      };
    })
    .sort((a, b) => b.goalProb - a.goalProb || b.goals - a.goals)
    .slice(0, 3);
}

export const PreMatchPlayersTab: React.FC<PreMatchPlayersTabProps> = ({
  match,
  allMatches,
  homeXg,
  awayXg,
  onSelectPlayer,
}) => {
  const [pool, setPool] = useState<PlayerAnalyticsProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAllPlayersAnalyticsPool(allMatches)
      .then((data) => {
        if (active) setPool(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [allMatches]);

  const candidates = useMemo(() => {
    const homeTop = buildGoalscorerWatch(pool, match.home_team, 'HOME', homeXg);
    const awayTop = buildGoalscorerWatch(pool, match.away_team, 'AWAY', awayXg);
    return [...homeTop, ...awayTop].sort((a, b) => b.goalProb - a.goalProb);
  }, [pool, match.home_team, match.away_team, homeXg, awayXg]);

  const openProfile = (c: GoalscorerCandidate) => {
    if (!onSelectPlayer) return;
    onSelectPlayer({
      id: Number(String(c.id).replace(/\D/g, '')) || 0,
      name: c.name,
      teamName: c.teamName,
      number: 0,
      pos: normalizePositionCode(c.pos),
    });
  };

  if (loading) {
    return (
      <View style={styles.loadingCard}>
        <ActivityIndicator size="small" color="#00E676" />
        <Text style={styles.loadingText}>Đang tổng hợp dữ liệu nhân sự 2 đội...</Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Cầu thủ dễ ghi bàn nhất trận</Text>
      <Text style={styles.sub}>
        Ước tính từ xG kỳ vọng ({homeXg.toFixed(2)} - {awayXg.toFixed(2)}) và hiệu suất mùa giải
      </Text>

      {candidates.length === 0 ? (
        <Text style={styles.emptyText}>Chưa có dữ liệu cầu thủ của hai CLB này.</Text>
      ) : (
        candidates.map((c) => {
          const isHome = c.teamSide === 'HOME';
          return (
            <TouchableOpacity
              key={`${c.teamSide}-${c.id}`}
              activeOpacity={0.75}
              style={styles.row}
              onPress={() => openProfile(c)}
            >
              <View style={[styles.sideTag, isHome ? styles.homeTag : styles.awayTag]}>
                <Text style={styles.sideTagText}>{isHome ? 'CHỦ' : 'KHÁCH'}</Text>
              </View>

              <View style={styles.infoCol}>
                <Text style={styles.playerName} numberOfLines={1}>
                  {c.name} <Text style={styles.posText}>({c.pos})</Text>
                </Text>
                <Text style={styles.metaText} numberOfLines={1}>
                  {c.teamName} • {c.goals} bàn, {c.assists} KT / {c.appearances} trận
                </Text>
              </View>

              <View style={styles.probBadge}>
                <Text style={styles.probText}>{c.goalProb}%</Text>
              </View>
            </TouchableOpacity>
          );
        })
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
  loadingCard: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: { color: '#94A3B8', fontSize: 12 },
  title: { color: '#F9FAFB', fontSize: 14, fontWeight: '700' },
  sub: { color: '#94A3B8', fontSize: 11, marginTop: 2, marginBottom: 10 },
  emptyText: { color: '#64748B', fontSize: 12, textAlign: 'center', paddingVertical: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  sideTag: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  homeTag: { backgroundColor: '#10B98122' },
  awayTag: { backgroundColor: '#3B82F622' },
  sideTagText: { color: '#E2E8F0', fontSize: 9.5, fontWeight: '800' },
  infoCol: { flex: 1 },
  playerName: { color: '#F8FAFC', fontSize: 13, fontWeight: '700' },
  posText: { color: '#38BDF8', fontSize: 11 },
  metaText: { color: '#94A3B8', fontSize: 10.5, marginTop: 2 },
  probBadge: {
    backgroundColor: '#1E293B',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#00E67655',
  },
  probText: { color: '#00E676', fontSize: 13, fontWeight: '800' },
});
