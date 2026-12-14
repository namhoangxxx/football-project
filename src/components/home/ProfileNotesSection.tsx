import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MatchNoteRecord } from '../../services/matchCommentService';
import { Match } from '../../types/football';

interface ProfileNotesSectionProps {
  notes: MatchNoteRecord[];
  matches: Match[];
  savedMatchCount: number;
  onCloseModal: () => void;
  onSelectMatch?: (match: Match) => void;
}

export const ProfileNotesSection: React.FC<ProfileNotesSectionProps> = ({
  notes,
  matches,
  savedMatchCount,
  onCloseModal,
  onSelectMatch,
}) => {
  const enrichedNotes = useMemo(() => {
    const matchMap = new Map<string, Match>();
    for (const m of matches) {
      const key = String(m.event_id ?? m.id ?? '');
      if (key) matchMap.set(key, m);
    }

    return (notes || []).map((n, idx) => {
      const key = String(n.event_id ?? '');
      const matched = key ? matchMap.get(key) : undefined;
      return {
        id: n.id ?? `${key}-${idx}`,
        note: n.note,
        matchObj: matched,
        matchTitle: matched
          ? `${matched.home_team} vs ${matched.away_team}`
          : `Trận đấu #${idx + 1}`,
        leagueLabel: matched?.league || '',
      };
    });
  }, [notes, matches]);

  return (
    <>
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Ghi chú phân tích ({enrichedNotes.length})</Text>
        <Text style={styles.savedMatchTag}>{savedMatchCount} trận đã lưu</Text>
      </View>

      {enrichedNotes.length === 0 ? (
        <Text style={styles.emptyText}>
          Chưa có ghi chú nào. Vào màn chi tiết trận đấu và bấm biểu tượng "📝" để lưu.
        </Text>
      ) : (
        enrichedNotes.map((item) => {
          const canOpenMatch = Boolean(item.matchObj && onSelectMatch);
          return (
            <TouchableOpacity
              key={String(item.id)}
              style={[styles.noteCard, !canOpenMatch && styles.noteCardDisabled]}
              activeOpacity={canOpenMatch ? 0.75 : 1}
              onPress={() => {
                if (item.matchObj && onSelectMatch) {
                  onCloseModal();
                  onSelectMatch(item.matchObj);
                }
              }}
            >
              <View style={styles.noteCardHeader}>
                <Text style={styles.noteMatchTitle} numberOfLines={1}>
                  📝 {item.matchTitle}
                </Text>
                {item.leagueLabel ? (
                  <Text style={styles.noteLeagueBadge}>{item.leagueLabel}</Text>
                ) : null}
              </View>
              <Text style={styles.noteContent} numberOfLines={3}>
                {item.note}
              </Text>
            </TouchableOpacity>
          );
        })
      )}
    </>
  );
};

const styles = StyleSheet.create({
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: { color: '#E2E8F0', fontSize: 13.5, fontWeight: '700' },
  savedMatchTag: { color: '#FACC15', fontSize: 11.5, fontWeight: '700' },
  emptyText: { color: '#77837C', fontSize: 12.5, lineHeight: 18 },
  noteCard: {
    backgroundColor: '#1E2320',
    borderRadius: 10,
    padding: 11,
    borderWidth: 1,
    borderColor: '#2A312D',
    gap: 5,
  },
  noteCardDisabled: { opacity: 0.75 },
  noteCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  noteMatchTitle: { color: '#F8FAFC', fontSize: 13, fontWeight: '700', flex: 1 },
  noteLeagueBadge: {
    color: '#00E676',
    fontSize: 10.5,
    fontWeight: '700',
    backgroundColor: '#00E67618',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  noteContent: { color: '#CBD5E1', fontSize: 12.5, lineHeight: 18 },
});