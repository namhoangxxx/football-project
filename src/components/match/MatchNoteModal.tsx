import React, { useEffect, useState } from 'react';
import {
    Alert,
    Modal,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { saveMatchNote } from '../../services/matchCommentService';
import { Match } from '../../types/football';

interface MatchNoteModalProps {
  visible: boolean;
  match: Match;
  initialNote: string;
  onClose: () => void;
  onSaved: (newNote: string) => void;
}

export const MatchNoteModal: React.FC<MatchNoteModalProps> = ({
  visible,
  match,
  initialNote,
  onClose,
  onSaved,
}) => {
  const { user } = useAuth();
  const [text, setText] = useState(initialNote);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) setText(initialNote);
  }, [visible, initialNote]);

  const eventId = String(match.event_id ?? match.id ?? '');

  const handleSave = async () => {
    if (!user?.id || !eventId || saving) return;
    setSaving(true);
    try {
      const res = await saveMatchNote(user.id, eventId, text);
      onSaved(res?.note || '');
      onClose();
    } catch (err: any) {
      Alert.alert('Lỗi', err?.message || 'Không thể lưu ghi chú.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <Text style={styles.title}>Sổ tay Phân tích Cá nhân</Text>
          <Text style={styles.subtitle}>
            {match.home_team} vs {match.away_team} (Chỉ mình bạn xem được)
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Ghi chú nhận định chiến thuật, nhân sự, kèo tâm đắc..."
            placeholderTextColor="#64748B"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={600}
            textAlignVertical="top"
          />

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>Đóng</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.saveBtn}
              disabled={saving}
              onPress={handleSave}
            >
              <Text style={styles.saveText}>{saving ? 'Đang lưu...' : 'Lưu ghi chú'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    padding: 18,
  },
  dialog: {
    backgroundColor: '#161918',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2A312D',
    gap: 10,
  },
  title: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '800' },
  subtitle: { color: '#00E676', fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: '#101312',
    borderRadius: 10,
    padding: 12,
    height: 130,
    color: '#F8FAFC',
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#28302C',
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  cancelBtn: {
    backgroundColor: '#242926',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  cancelText: { color: '#CBD5E1', fontSize: 12.5, fontWeight: '700' },
  saveBtn: {
    backgroundColor: '#00E676',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  saveText: { color: '#0A140E', fontSize: 12.5, fontWeight: '800' },
});