import React, { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Match } from '../../types/football';
import { MatchEventItem, TeamLineup } from '../../types/matchDetail';
import { MatchTeamIdentities } from '../../types/tactical';
import {
  buildMatchHighlights,
  HighlightItem,
} from '../../utils/matchHighlightsHelper';

interface MatchHighlightsProps {
  events?: MatchEventItem[];
  teamIdentities?: MatchTeamIdentities;
  match: Match;
  lineups?: TeamLineup[];
  loading?: boolean;
}

export const MatchHighlights: React.FC<MatchHighlightsProps> = ({
  events = [],
  teamIdentities,
  match,
  lineups,
  loading = false,
}) => {
  const { home, away, hasHighlights } = useMemo(() => {
    return buildMatchHighlights(events, teamIdentities, match, lineups);
  }, [events, teamIdentities, match, lineups]);

  const renderEventIcon = (item: HighlightItem) => {
    if (item.type === 'GOAL') {
      return <Text style={styles.goalIcon}>⚽</Text>;
    }

    if (item.type === 'YELLOW_CARD') {
      return <View style={[styles.cardBadge, styles.yellowCard]} />;
    }

    if (item.type === 'RED_CARD') {
      return <View style={[styles.cardBadge, styles.redCard]} />;
    }

    if (item.type === 'SECOND_YELLOW_CARD') {
      return (
        <View style={styles.dualCardContainer}>
          <View style={[styles.cardBadge, styles.secondYellowBase]} />
          <View style={[styles.cardBadge, styles.secondYellowRed]} />
        </View>
      );
    }

    return null;
  };

  const renderHighlightRow = (item: HighlightItem, key: string) => {
    const isGoal = item.type === 'GOAL';
    const isSecondYellow = item.type === 'SECOND_YELLOW_CARD';
    const minuteText = isGoal ? item.minutesDisplay : item.minuteDisplay;

    return (
      <View key={key} style={styles.eventRow}>
        <View style={styles.iconBox}>{renderEventIcon(item)}</View>
        <Text style={styles.eventText}>
          <Text style={styles.playerName}>{item.playerName}</Text>
          <Text style={styles.minute}> {minuteText}</Text>
          {isSecondYellow ? (
            <Text style={styles.secondYellowTag}> (Vàng thứ hai)</Text>
          ) : null}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.divider} />

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color="#00E676" />
          <Text style={styles.loadingText}>Đang tải sự kiện...</Text>
        </View>
      ) : !hasHighlights ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Chưa có dữ liệu sự kiện cho trận đấu này
          </Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {/* Cột đội nhà */}
          <View style={styles.column}>
            {home.length > 0 ? (
              home.map((item, idx) =>
                renderHighlightRow(item, `home-item-${idx}-${item.id}`)
              )
            ) : (
              <View style={styles.noEventPlaceholder} />
            )}
          </View>

          {/* Đường phân cách mảnh giữa 2 cột */}
          <View style={styles.columnDivider} />

          {/* Cột đội khách */}
          <View style={styles.column}>
            {away.length > 0 ? (
              away.map((item, idx) =>
                renderHighlightRow(item, `away-item-${idx}-${item.id}`)
              )
            ) : (
              <View style={styles.noEventPlaceholder} />
            )}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginTop: 10,
  },
  divider: {
    height: 1,
    backgroundColor: '#262626',
    marginBottom: 10,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  loadingText: {
    color: '#888',
    fontSize: 12,
  },
  emptyBox: {
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: '#777',
    fontSize: 12,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    width: '100%',
  },
  column: {
    flex: 1,
    paddingHorizontal: 4,
  },
  columnDivider: {
    width: 1,
    backgroundColor: '#222222',
    alignSelf: 'stretch',
    marginHorizontal: 4,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  iconBox: {
    width: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    marginTop: 1.5,
  },
  goalIcon: {
    fontSize: 12,
    lineHeight: 14,
  },
  cardBadge: {
    width: 9,
    height: 13,
    borderRadius: 2,
  },
  yellowCard: {
    backgroundColor: '#FFD600',
  },
  redCard: {
    backgroundColor: '#FF5252',
  },
  dualCardContainer: {
    width: 14,
    height: 13,
    position: 'relative',
  },
  secondYellowBase: {
    position: 'absolute',
    left: 0,
    top: 0,
    backgroundColor: '#FFD600',
  },
  secondYellowRed: {
    position: 'absolute',
    left: 5,
    top: 0,
    backgroundColor: '#FF5252',
  },
  eventText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    color: '#E0E0E0',
  },
  playerName: {
    fontWeight: '600',
    color: '#FFFFFF',
  },
  minute: {
    fontWeight: '700',
    color: '#00E676',
    fontSize: 11.5,
  },
  secondYellowTag: {
    color: '#FF7043',
    fontSize: 11,
    fontWeight: '600',
  },
  noEventPlaceholder: {
    height: 6,
  },
});
