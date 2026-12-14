import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { EloPoint } from '../../types/prediction';

interface EloSparklineCardProps {
  homeTeam: string;
  awayTeam: string;
  homeSeries: EloPoint[];
  awaySeries: EloPoint[];
}

export const EloSparklineCard: React.FC<EloSparklineCardProps> = ({
  homeTeam,
  awayTeam,
  homeSeries,
  awaySeries,
}) => {
  const width = 300;
  const height = 96;
  const padX = 12;
  const padY = 12;

  const allVals = [...homeSeries.map((p) => p.elo), ...awaySeries.map((p) => p.elo)];
  const minVal = allVals.length > 0 ? Math.min(...allVals) - 15 : 1450;
  const maxVal = allVals.length > 0 ? Math.max(...allVals) + 15 : 1550;
  const range = Math.max(20, maxVal - minVal);

  const toCoords = (series: EloPoint[]) => {
    if (series.length === 0) return [];
    const n = series.length;
    return series.map((pt, idx) => {
      const x = n === 1 ? width / 2 : padX + (idx / (n - 1)) * (width - padX * 2);
      const y = height - padY - ((pt.elo - minVal) / range) * (height - padY * 2);
      return { x, y, elo: pt.elo };
    });
  };

  const homeCoords = toCoords(homeSeries);
  const awayCoords = toCoords(awaySeries);
  const homePoints = homeCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const awayPoints = awayCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Đà biến động Elo (8 trận gần nhất)</Text>
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, styles.dotHome]} />
          <Text style={styles.legendText} numberOfLines={1}>
            {homeTeam} ({homeSeries[homeSeries.length - 1]?.elo ?? 1500})
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, styles.dotAway]} />
          <Text style={styles.legendText} numberOfLines={1}>
            {awayTeam} ({awaySeries[awaySeries.length - 1]?.elo ?? 1500})
          </Text>
        </View>
      </View>

      {allVals.length === 0 ? (
        <Text style={styles.emptyText}>Chưa đủ lịch sử trận để vẽ biểu đồ Elo.</Text>
      ) : (
        <View style={styles.svgBox}>
          <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
            <Line x1={padX} y1={height / 2} x2={width - padX} y2={height / 2} stroke="#1E293B" strokeDasharray="4 4" strokeWidth={1} />
            {awayCoords.length > 1 && (
              <Polyline fill="none" stroke="#3B82F6" strokeWidth={2.2} points={awayPoints} />
            )}
            {homeCoords.length > 1 && (
              <Polyline fill="none" stroke="#10B981" strokeWidth={2.4} points={homePoints} />
            )}
            {awayCoords.map((c, idx) => (
              <Circle key={`a-${idx}`} cx={c.x} cy={c.y} r={3} fill="#3B82F6" />
            ))}
            {homeCoords.map((c, idx) => (
              <Circle key={`h-${idx}`} cx={c.x} cy={c.y} r={3.2} fill="#10B981" />
            ))}
          </Svg>
        </View>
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
  headerRow: { marginBottom: 6 },
  title: { color: '#F9FAFB', fontSize: 13.5, fontWeight: '700' },
  legendRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, gap: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotHome: { backgroundColor: '#10B981' },
  dotAway: { backgroundColor: '#3B82F6' },
  legendText: { color: '#CBD5E1', fontSize: 11.5, fontWeight: '600', flex: 1 },
  svgBox: { backgroundColor: '#0F172A', borderRadius: 10, paddingVertical: 6 },
  emptyText: { color: '#64748B', fontSize: 12, textAlign: 'center', paddingVertical: 14 },
});
