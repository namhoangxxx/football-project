import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { supabase } from '../config/supabase';

interface OtpVerifyScreenProps {
  email: string;
  mode: 'signup' | 'recovery';
  onBack: () => void;
}

const PitchLogoIcon = () => (
  <Svg width={46} height={33} viewBox="0 0 50 36" fill="none">
    <Rect
      x="2"
      y="2"
      width="46"
      height="32"
      rx="6"
      stroke="#00E676"
      strokeWidth="2.8"
    />
    <Line x1="25" y1="2" x2="25" y2="34" stroke="#00E676" strokeWidth="2.4" />
    <Circle cx="25" cy="18" r="5.5" stroke="#00E676" strokeWidth="2.4" />
  </Svg>
);

const LockIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Rect
      x="5"
      y="11"
      width="14"
      height="10"
      rx="2.5"
      stroke="#8E9691"
      strokeWidth="1.8"
    />
    <Path
      d="M8 11V7.5C8 5.3 9.8 3.5 12 3.5C14.2 3.5 16 5.3 16 7.5V11"
      stroke="#8E9691"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <Circle cx="12" cy="16" r="1.3" fill="#8E9691" />
  </Svg>
);

export const OtpVerifyScreen: React.FC<OtpVerifyScreenProps> = ({
  email,
  mode,
  onBack,
}) => {
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [timer, setTimer] = useState(60);

  useEffect(() => {
    if (timer <= 0) return;
    const interval = setInterval(() => {
      setTimer((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const handleVerify = async () => {
    const cleanOtp = otp.trim();
    if (cleanOtp.length < 6) {
      Alert.alert('Thiếu mã OTP', 'Vui lòng nhập đủ 6 chữ số đã gửi về email.');
      return;
    }

    if (mode === 'recovery' && newPassword.length < 6) {
      Alert.alert('Mật khẩu quá ngắn', 'Mật khẩu mới cần tối thiểu 6 ký tự.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: cleanOtp,
        type: mode,
      });

      if (error) {
        Alert.alert('Xác thực thất bại', 'Mã OTP không đúng hoặc đã hết hạn.');
        return;
      }

      if (mode === 'recovery') {
        const { error: updateErr } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (updateErr) {
          Alert.alert('Lỗi cập nhật mật khẩu', updateErr.message);
          return;
        }
        Alert.alert('Thành công', 'Mật khẩu của bạn đã được cập nhật.');
      }
    } catch (err: any) {
      Alert.alert('Lỗi', err?.message || 'Không thể xác thực mã OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (timer > 0) return;
    setLoading(true);
    try {
      const { error } =
        mode === 'signup'
          ? await supabase.auth.resend({ type: 'signup', email })
          : await supabase.auth.resetPasswordForEmail(email);

      if (error) {
        Alert.alert('Không thể gửi lại', error.message);
      } else {
        setTimer(60);
        Alert.alert('Đã gửi lại mã', 'Vui lòng kiểm tra hộp thư email của bạn.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backText}>← Quay lại</Text>
        </TouchableOpacity>

        <View style={styles.content}>
          <PitchLogoIcon />
          <Text style={styles.title}>
            {mode === 'signup' ? 'XÁC THỰC EMAIL' : 'ĐẶT LẠI MẬT KHẨU'}
          </Text>
          <Text style={styles.subtitle}>
            Nhập mã OTP 6 chữ số đã được gửi tới:{'\n'}
            <Text style={styles.emailText}>{email}</Text>
          </Text>

          <TextInput
            style={styles.otpInput}
            placeholder="000000"
            placeholderTextColor="#3A423D"
            value={otp}
            onChangeText={setOtp}
            keyboardType="number-pad"
            maxLength={6}
          />

          {mode === 'recovery' && (
            <View style={styles.inputWrapper}>
              <View style={styles.leftIcon}>
                <LockIcon />
              </View>
              <TextInput
                style={styles.passwordInput}
                placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
                placeholderTextColor="#757D78"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
              />
            </View>
          )}

          <TouchableOpacity
            style={styles.verifyBtn}
            onPress={handleVerify}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#0A140E" />
            ) : (
              <Text style={styles.verifyBtnText}>
                {mode === 'signup' ? 'XÁC NHẬN & VÀO ỨNG DỤNG' : 'CẬP NHẬT MẬT KHẨU'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.resendBtn, timer > 0 && styles.disabledResend]}
            onPress={handleResend}
            disabled={timer > 0 || loading}
          >
            <Text style={[styles.resendText, timer > 0 && styles.disabledResendText]}>
              {timer > 0 ? `Gửi lại mã sau ${timer}s` : 'Gửi lại mã OTP'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111412' },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 32 },
  backBtn: { marginTop: 18, paddingVertical: 8, alignSelf: 'flex-start' },
  backText: { color: '#8E9691', fontSize: 14.5, fontWeight: '600' },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 18,
    marginBottom: 10,
  },
  subtitle: {
    color: '#8E9691',
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 28,
  },
  emailText: { color: '#00E676', fontWeight: '700' },
  otpInput: {
    backgroundColor: '#191D1A',
    borderRadius: 16,
    width: '100%',
    height: 62,
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 12,
    borderWidth: 1,
    borderColor: '#282E2A',
    marginBottom: 16,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#191D1A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#282E2A',
    height: 54,
    width: '100%',
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  leftIcon: { marginRight: 12 },
  passwordInput: { flex: 1, color: '#FFFFFF', fontSize: 15, paddingVertical: 0 },
  verifyBtn: {
    backgroundColor: '#00E676',
    borderRadius: 27,
    width: '100%',
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 18,
  },
  verifyBtnText: { color: '#0A140E', fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
  resendBtn: { padding: 8 },
  resendText: { color: '#00E676', fontSize: 14, fontWeight: '600' },
  disabledResend: { opacity: 0.55 },
  disabledResendText: { color: '#757D78' },
});