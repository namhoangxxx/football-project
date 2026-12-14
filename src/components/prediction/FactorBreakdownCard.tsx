import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PredictionFactor } from '../../types/prediction';

interface FactorBreakdownCardProps {
  homeTeam: string;
  awayTeam: string;
  factors: PredictionFactor[];
}

export const FactorBreakdownCard: React.FC<FactorBreakdownCardProps> = ({
  homeTeam,
  awayTeam,
  factors,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Phân rã Yếu tố Tác động</Text>
        <Text style={styles.legendText} numberOfLines={1}>
          {homeTeam.split(' ')[0]} ◀ ● ▶ {awayTeam.split(' ')[0]}
        </Text>
      </View>

      <View style={styles.list}>
        {factors.map((f) => {
          const clamped = Math.max(-100, Math.min(100, f.impact));
          const widthPct = Math.abs(clamped) / 2;
          const favorsHome = clamped >= 0;

          return (
            <View key={f.key} style={styles.row}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>{f.label}</Text>
                <Text style={styles.detail} numberOfLines={1}>
                  {f.detail}
                </Text>
              </View>

              <View style={styles.track}>
                <View style={styles.halfLeft}>
                  {favorsHome && widthPct > 0 && (
                    <View style={[styles.homeFill, { width: `${widthPct * 2}%` }]} />
                  )}
                </View>
                <View style={styles.centerTick} />
                <View style={styles.halfRight}>
                  {!favorsHome && widthPct > 0 && (
                    <View style={[styles.awayFill, { width: `${widthPct * 2}%` }]} />
                  )}
                </View>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { borderTopWidth: 1, borderTopColor: '#1F2937', paddingTop: 12, marginBottom: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { color: '#F8FAFC', fontSize: 13, fontWeight: '700' },
  legendText: { color: '#64748B', fontSize: 10.5, fontWeight: '600', maxWidth: '48%' },
  list: { gap: 8 },
  row: { gap: 4 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: '#CBD5E1', fontSize: 11.5, fontWeight: '600' },
  detail: { color: '#94A3B8', fontSize: 10.5, maxWidth: '58%' },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 7,
    backgroundColor: '#0F172A',
    borderRadius: 4,
    overflow: 'hidden',
  },
  halfLeft: { flex: 1, height: '100%', alignItems: 'flex-end', justifyContent: 'center' },
  halfRight: { flex: 1, height: '100%', alignItems: 'flex-start', justifyContent: 'center' },
  centerTick: { width: 2, height: '100%', backgroundColor: '#475569' },
  homeFill: { height: '100%', backgroundColor: '#10B981', borderTopLeftRadius: 4, borderBottomLeftRadius: 4 },
  awayFill: { height: '100%', backgroundColor: '#3B82F6', borderTopRightRadius: 4, borderBottomRightRadius: 4 },
});
