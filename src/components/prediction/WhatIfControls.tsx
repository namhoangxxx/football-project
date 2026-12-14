import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TempoMode, WhatIfScenario } from '../../types/prediction';

interface WhatIfControlsProps {
  homeTeam: string;
  awayTeam: string;
  scenario: WhatIfScenario;
  onChange: (next: WhatIfScenario) => void;
  onReset: () => void;
}

const TEMPO_OPTIONS: Array<{ key: TempoMode; label: string }> = [
  { key: 'TIGHT', label: 'Thận trọng' },
  { key: 'NORMAL', label: 'Cân bằng' },
  { key: 'OPEN', label: 'Đôi công' },
];

export const WhatIfControls: React.FC<WhatIfControlsProps> = ({
  homeTeam,
  awayTeam,
  scenario,
  onChange,
  onReset,
}) => {
  const isModified =
    Boolean(scenario.neutralVenue) ||
    Boolean(scenario.homeKeyMissing) ||
    Boolean(scenario.awayKeyMissing) ||
    (scenario.tempo && scenario.tempo !== 'NORMAL');

  const shortHome = homeTeam.split(' ')[0];
  const shortAway = awayTeam.split(' ')[0];

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Giả lập Kịch bản (What-If)</Text>
        {isModified && (
          <TouchableOpacity onPress={onReset}>
            <Text style={styles.resetText}>Đặt lại</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.chipsRow}>
        <TouchableOpacity
          style={[styles.chip, scenario.neutralVenue && styles.chipActive]}
          onPress={() => onChange({ ...scenario, neutralVenue: !scenario.neutralVenue })}
        >
          <Text style={[styles.chipText, scenario.neutralVenue && styles.chipTextActive]}>
            Sân trung lập
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.chip, scenario.homeKeyMissing && styles.chipActiveWarn]}
          onPress={() => onChange({ ...scenario, homeKeyMissing: !scenario.homeKeyMissing })}
        >
          <Text style={[styles.chipText, scenario.homeKeyMissing && styles.chipTextWarn]}>
            {shortHome} thiếu trụ cột
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.chip, scenario.awayKeyMissing && styles.chipActiveWarn]}
          onPress={() => onChange({ ...scenario, awayKeyMissing: !scenario.awayKeyMissing })}
        >
          <Text style={[styles.chipText, scenario.awayKeyMissing && styles.chipTextWarn]}>
            {shortAway} thiếu trụ cột
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tempoRow}>
        <Text style={styles.tempoLabel}>Nhịp độ:</Text>
        {TEMPO_OPTIONS.map((opt) => {
          const active = (scenario.tempo || 'NORMAL') === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[styles.tempoBtn, active && styles.tempoBtnActive]}
              onPress={() => onChange({ ...scenario, tempo: opt.key })}
            >
              <Text style={[styles.tempoText, active && styles.tempoTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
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
  resetText: { color: '#38BDF8', fontSize: 11.5, fontWeight: '600' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  chip: { backgroundColor: '#0F172A', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: '#334155' },
  chipActive: { backgroundColor: '#10B98122', borderColor: '#10B981' },
  chipActiveWarn: { backgroundColor: '#F59E0B22', borderColor: '#F59E0B' },
  chipText: { color: '#94A3B8', fontSize: 11, fontWeight: '600' },
  chipTextActive: { color: '#10B981', fontWeight: '700' },
  chipTextWarn: { color: '#FBBF24', fontWeight: '700' },
  tempoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tempoLabel: { color: '#94A3B8', fontSize: 11, fontWeight: '600', marginRight: 2 },
  tempoBtn: { flex: 1, backgroundColor: '#0F172A', borderRadius: 8, paddingVertical: 5, alignItems: 'center', borderWidth: 1, borderColor: '#1E293B' },
  tempoBtnActive: { backgroundColor: '#1E293B', borderColor: '#38BDF8' },
  tempoText: { color: '#64748B', fontSize: 11, fontWeight: '600' },
  tempoTextActive: { color: '#38BDF8', fontWeight: '700' },
});
