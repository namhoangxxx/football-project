import React, { useState } from 'react';
import { StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { formatHandicapLabel } from '../../services/prediction/dixonColes';
import { MarketImpliedMetrics } from '../../types/prediction';

interface MarketComparisonCardProps {
  homeTeam: string;
  awayTeam: string;
  fairHandicapLine: number;
  fairHandicapHomeCoverProb: number;
  fairGoalLine: number;
  fairGoalLineOverProb: number;
  marketMetrics: MarketImpliedMetrics | null;
  useMarketBlend: boolean;
  onToggleMarketBlend: (val: boolean) => void;
  manualHandicapLine: number | null;
  manualGoalLine: number | null;
  onChangeManualLines: (handicap: number | null, goalLine: number | null) => void;
}

function stepValue(current: number | null, fallback: number, delta: number, min: number, max: number) {
  const base = current ?? fallback;
  const next = Math.round((base + delta) * 4) / 4;
  return Math.max(min, Math.min(max, next));
}

export const MarketComparisonCard: React.FC<MarketComparisonCardProps> = ({
  homeTeam,
  awayTeam,
  fairHandicapLine,
  fairHandicapHomeCoverProb,
  fairGoalLine,
  fairGoalLineOverProb,
  marketMetrics,
  useMarketBlend,
  onToggleMarketBlend,
  manualHandicapLine,
  manualGoalLine,
  onChangeManualLines,
}) => {
  const [editorOpen, setEditorOpen] = useState(false);

  const hasMarket = Boolean(marketMetrics);
  const marketDiff =
    marketMetrics?.handicapLine != null
      ? Number((fairHandicapLine - marketMetrics.handicapLine).toFixed(2))
      : null;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Định giá Chấp & Tổng bàn</Text>
        <TouchableOpacity onPress={() => setEditorOpen((v) => !v)}>
          <Text style={styles.toggleEditText}>
            {editorOpen ? 'Thu gọn' : 'Nhập tham chiếu'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.grid}>
        <View style={styles.metricBox}>
          <Text style={styles.metricLabel}>Chấp cân bằng AI</Text>
          <Text style={styles.metricValue}>
            {homeTeam.split(' ')[0]} {formatHandicapLabel(fairHandicapLine)}
          </Text>
          <Text style={styles.metricSub}>
            Cửa trên giữ kèo: {fairHandicapHomeCoverProb}%
          </Text>
        </View>

        <View style={styles.metricBox}>
          <Text style={styles.metricLabel}>Mốc Tổng bàn AI</Text>
          <Text style={styles.metricValue}>{fairGoalLine} bàn</Text>
          <Text style={styles.metricSub}>
            Xác suất Tài mốc này: {fairGoalLineOverProb}%
          </Text>
        </View>
      </View>

      {hasMarket && marketMetrics && (
        <View style={styles.marketBox}>
          <View style={styles.marketHeader}>
            <Text style={styles.marketTitle}>
              Tham chiếu ({marketMetrics.provider})
            </Text>
            <View style={styles.blendRow}>
              <Text style={styles.blendLabel}>Pha trộn AI</Text>
              <Switch
                value={useMarketBlend}
                onValueChange={onToggleMarketBlend}
                trackColor={{ false: '#334155', true: '#10B98188' }}
                thumbColor={useMarketBlend ? '#10B981' : '#94A3B8'}
              />
            </View>
          </View>

          <Text style={styles.marketDetail}>
            Chấp: {formatHandicapLabel(marketMetrics.handicapLine)} • Mốc bàn:{' '}
            {marketMetrics.goalLine ?? 'N/A'} • Giải ngược 1X2: {marketMetrics.homeWinProb}% /{' '}
            {marketMetrics.drawProb}% / {marketMetrics.awayWinProb}%
          </Text>

          {marketDiff != null && Math.abs(marketDiff) >= 0.25 && (
            <Text style={styles.diffHint}>
              Độ lệch AI vs Thị trường:{' '}
              {marketDiff < 0
                ? `${homeTeam} được AI đánh giá cao hơn thị trường (${Math.abs(marketDiff)} bàn)`
                : `${awayTeam} được AI đánh giá cao hơn thị trường (${Math.abs(marketDiff)} bàn)`}
            </Text>
          )}
        </View>
      )}

      {editorOpen && (
        <View style={styles.editorBox}>
          <View style={styles.stepperRow}>
            <Text style={styles.stepperLabel}>Chấp (Đội nhà):</Text>
            <View style={styles.stepperControls}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() =>
                  onChangeManualLines(
                    stepValue(manualHandicapLine, fairHandicapLine, -0.25, -2.5, 2.5),
                    manualGoalLine
                  )
                }
              >
                <Text style={styles.stepBtnText}>-0.25</Text>
              </TouchableOpacity>
              <Text style={styles.stepperVal}>
                {formatHandicapLabel(manualHandicapLine ?? fairHandicapLine)}
              </Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() =>
                  onChangeManualLines(
                    stepValue(manualHandicapLine, fairHandicapLine, 0.25, -2.5, 2.5),
                    manualGoalLine
                  )
                }
              >
                <Text style={styles.stepBtnText}>+0.25</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.stepperRow}>
            <Text style={styles.stepperLabel}>Mốc Tổng bàn:</Text>
            <View style={styles.stepperControls}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() =>
                  onChangeManualLines(
                    manualHandicapLine,
                    stepValue(manualGoalLine, fairGoalLine, -0.25, 1.5, 4.5)
                  )
                }
              >
                <Text style={styles.stepBtnText}>-0.25</Text>
              </TouchableOpacity>
              <Text style={styles.stepperVal}>
                {manualGoalLine ?? fairGoalLine}
              </Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() =>
                  onChangeManualLines(
                    manualHandicapLine,
                    stepValue(manualGoalLine, fairGoalLine, 0.25, 1.5, 4.5)
                  )
                }
              >
                <Text style={styles.stepBtnText}>+0.25</Text>
              </TouchableOpacity>
            </View>
          </View>

          {(manualHandicapLine != null || manualGoalLine != null) && (
            <TouchableOpacity
              onPress={() => onChangeManualLines(null, null)}
              style={styles.resetManualBtn}
            >
              <Text style={styles.resetManualText}>Xóa tham chiếu thủ công</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { borderTopWidth: 1, borderTopColor: '#1F2937', paddingTop: 12, marginBottom: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { color: '#F8FAFC', fontSize: 13, fontWeight: '700' },
  toggleEditText: { color: '#38BDF8', fontSize: 11.5, fontWeight: '600' },
  grid: { flexDirection: 'row', gap: 8 },
  metricBox: { flex: 1, backgroundColor: '#0F172A', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#1E293B' },
  metricLabel: { color: '#94A3B8', fontSize: 10.5, fontWeight: '600' },
  metricValue: { color: '#00E676', fontSize: 14, fontWeight: '800', marginTop: 3 },
  metricSub: { color: '#64748B', fontSize: 10, marginTop: 2 },
  marketBox: { marginTop: 8, backgroundColor: '#0F172A', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#38BDF833' },
  marketHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  marketTitle: { color: '#38BDF8', fontSize: 11.5, fontWeight: '700', flex: 1 },
  blendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  blendLabel: { color: '#CBD5E1', fontSize: 11, fontWeight: '600' },
  marketDetail: { color: '#CBD5E1', fontSize: 11, marginTop: 4, lineHeight: 16 },
  diffHint: { color: '#FBBF24', fontSize: 10.5, marginTop: 4, fontWeight: '600' },
  editorBox: { marginTop: 8, backgroundColor: '#0F172A', borderRadius: 10, padding: 10, gap: 8, borderWidth: 1, borderColor: '#334155' },
  stepperRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepperLabel: { color: '#CBD5E1', fontSize: 11.5, fontWeight: '600' },
  stepperControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: { backgroundColor: '#1E293B', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: '#334155' },
  stepBtnText: { color: '#F8FAFC', fontSize: 11, fontWeight: '700' },
  stepperVal: { color: '#00E676', fontSize: 12.5, fontWeight: '800', minWidth: 42, textAlign: 'center' },
  resetManualBtn: { alignSelf: 'flex-end' },
  resetManualText: { color: '#F87171', fontSize: 11, fontWeight: '600' },
});
