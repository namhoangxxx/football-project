import React, { useState } from 'react';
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

export type AuthMode = 'LOGIN' | 'REGISTER' | 'FORGOT';

interface AuthScreenProps {
  onOtpSent: (email: string, mode: 'signup' | 'recovery') => void;
  onContinueAsGuest: () => void;
}

const PitchLogoIcon = () => (
  <Svg width={50} height={36} viewBox="0 0 50 36" fill="none">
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

const UserMailIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Circle cx="9" cy="8" r="3.5" stroke="#8E9691" strokeWidth="1.8" />
    <Path
      d="M3 19C3 16.2 5.7 14 9 14C10.2 14 11.3 14.3 12.2 14.8"
      stroke="#8E9691"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <Rect
      x="13"
      y="13"
      width="8.5"
      height="6.5"
      rx="1.5"
      stroke="#8E9691"
      strokeWidth="1.6"
    />
    <Path
      d="M13.5 14L17.25 16.8L21 14"
      stroke="#8E9691"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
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

const EyeIcon = ({ visible }: { visible: boolean }) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M2.5 12C4.3 7.8 7.8 5.5 12 5.5C16.2 5.5 19.7 7.8 21.5 12C19.7 16.2 16.2 18.5 12 18.5C7.8 18.5 4.3 16.2 2.5 12Z"
      stroke="#8E9691"
      strokeWidth="1.8"
    />
    <Circle cx="12" cy="12" r="2.8" stroke="#8E9691" strokeWidth="1.8" />
    {!visible && (
      <Line
        x1="4"
        y1="20"
        x2="20"
        y2="4"
        stroke="#8E9691"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    )}
  </Svg>
);

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onOtpSent,
  onContinueAsGuest,
}) => {
  const [mode, setMode] = useState<AuthMode>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleSubmit = async () => {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      Alert.alert('Email không hợp lệ', 'Vui lòng nhập đúng địa chỉ email.');
      return;
    }

    if (mode !== 'FORGOT') {
      if (password.length < 6) {
        Alert.alert('Mật khẩu quá ngắn', 'Mật khẩu cần tối thiểu 6 ký tự.');
        return;
      }
      if (mode === 'REGISTER' && password !== confirmPassword) {
        Alert.alert('Mật khẩu không khớp', 'Mật khẩu xác nhận chưa trùng khớp.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'LOGIN') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          Alert.alert(
            'Đăng nhập thất bại',
            error.message.includes('Invalid login credentials')
              ? 'Email hoặc mật khẩu không chính xác.'
              : error.message
          );
        }
        return;
      }

      if (mode === 'REGISTER') {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        });

        if (error) {
          Alert.alert(
            'Đăng ký thất bại',
            error.message.includes('already registered')
              ? 'Email này đã có tài khoản. Vui lòng đăng nhập.'
              : error.message
          );
          return;
        }

        if (data.user && data.user.identities && data.user.identities.length === 0) {
          Alert.alert(
            'Email đã tồn tại',
            'Mỗi email chỉ được tạo 1 tài khoản. Vui lòng chuyển sang Đăng nhập.'
          );
          switchMode('LOGIN');
          return;
        }

        onOtpSent(cleanEmail, 'signup');
        return;
      }

      if (mode === 'FORGOT') {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
        if (error) {
          Alert.alert('Không thể gửi mã', error.message);
          return;
        }
        onOtpSent(cleanEmail, 'recovery');
      }
    } catch (err: any) {
      Alert.alert('Lỗi kết nối', err?.message || 'Không thể kết nối tới máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  const headingTitle =
    mode === 'LOGIN' ? 'ĐĂNG NHẬP' : mode === 'REGISTER' ? 'ĐĂNG KÝ' : 'KHÔI PHỤC MẬT KHẨU';

  const headingSubtitle =
    mode === 'FORGOT'
      ? 'Nhập email đã đăng ký để nhận mã OTP đặt lại mật khẩu'
      : 'Phân tích dữ liệu & thống kê bóng đá chuyên sâu';

  const buttonLabel =
    mode === 'LOGIN'
      ? 'ĐĂNG NHẬP'
      : mode === 'REGISTER'
      ? 'ĐĂNG KÝ & NHẬN MÃ OTP'
      : 'GỬI MÃ XÁC THỰC OTP';

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandSection}>
          <PitchLogoIcon />
          <Text style={styles.brandName}>BALLMETRICS</Text>
          <Text style={styles.brandTagline}>Tactical Football Analytics</Text>
        </View>

        <View style={styles.headingSection}>
          <Text style={styles.headingTitle}>{headingTitle}</Text>
          <Text style={styles.headingSubtitle}>{headingSubtitle}</Text>
        </View>

        <View style={styles.formSection}>
          <View style={styles.inputWrapper}>
            <View style={styles.leftIcon}>
              <UserMailIcon />
            </View>
            <TextInput
              style={styles.input}
              placeholder="Email đăng nhập"
              placeholderTextColor="#757D78"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          {mode !== 'FORGOT' && (
            <View style={styles.inputWrapper}>
              <View style={styles.leftIcon}>
                <LockIcon />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Mật khẩu"
                placeholderTextColor="#757D78"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity
                style={styles.rightIcon}
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <EyeIcon visible={showPassword} />
              </TouchableOpacity>
            </View>
          )}

          {mode === 'REGISTER' && (
            <View style={styles.inputWrapper}>
              <View style={styles.leftIcon}>
                <LockIcon />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Nhập lại mật khẩu"
                placeholderTextColor="#757D78"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPassword}
              />
              <TouchableOpacity
                style={styles.rightIcon}
                onPress={() => setShowConfirmPassword((prev) => !prev)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <EyeIcon visible={showConfirmPassword} />
              </TouchableOpacity>
            </View>
          )}

          {mode === 'LOGIN' && (
            <TouchableOpacity
              style={styles.forgotLinkWrap}
              onPress={() => switchMode('FORGOT')}
            >
              <Text style={styles.forgotLinkText}>Quên mật khẩu?</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.primaryBtn, mode !== 'LOGIN' && styles.primaryBtnSpaced]}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#0A140E" />
            ) : (
              <Text style={styles.primaryBtnText}>{buttonLabel}</Text>
            )}
          </TouchableOpacity>

          <View style={styles.switchRow}>
            {mode === 'LOGIN' ? (
              <>
                <Text style={styles.switchHint}>Chưa có tài khoản? </Text>
                <TouchableOpacity onPress={() => switchMode('REGISTER')}>
                  <Text style={styles.switchAction}>Đăng ký ngay</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.switchHint}>Đã có tài khoản? </Text>
                <TouchableOpacity onPress={() => switchMode('LOGIN')}>
                  <Text style={styles.switchAction}>Đăng nhập ngay</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>

        <View style={styles.footerSection}>
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>Hoặc</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={styles.guestBtn}
            onPress={onContinueAsGuest}
            activeOpacity={0.75}
          >
            <Text style={styles.guestBtnText}>Tiếp tục với tư cách Khách (Guest)</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111412',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 42,
    paddingBottom: 28,
  },
  brandSection: {
    alignItems: 'center',
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginTop: 12,
  },
  brandTagline: {
    color: '#7E8782',
    fontSize: 12.5,
    marginTop: 4,
    letterSpacing: 0.3,
  },
  headingSection: {
    alignItems: 'center',
    marginTop: 28,
    marginBottom: 24,
  },
  headingTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  headingSubtitle: {
    color: '#8E9691',
    fontSize: 13.5,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
  },
  formSection: {
    width: '100%',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#191D1A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#282E2A',
    height: 54,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  leftIcon: {
    marginRight: 12,
  },
  rightIcon: {
    marginLeft: 10,
  },
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
    paddingVertical: 0,
  },
  forgotLinkWrap: {
    alignSelf: 'flex-end',
    marginTop: 2,
    marginBottom: 22,
  },
  forgotLinkText: {
    color: '#7D9B8A',
    fontSize: 13,
    fontWeight: '500',
  },
  primaryBtn: {
    backgroundColor: '#00E676',
    height: 54,
    borderRadius: 27,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#00E676',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  primaryBtnSpaced: {
    marginTop: 10,
  },
  primaryBtnText: {
    color: '#0A140E',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
  },
  switchHint: {
    color: '#CBD5E1',
    fontSize: 13.5,
  },
  switchAction: {
    color: '#00E676',
    fontSize: 13.5,
    fontWeight: '700',
  },
  footerSection: {
    marginTop: 28,
    alignItems: 'center',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: 18,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#232925',
  },
  dividerText: {
    color: '#7E8782',
    fontSize: 12.5,
    marginHorizontal: 14,
  },
  guestBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  guestBtnText: {
    color: '#7D9B8A',
    fontSize: 13.5,
    fontWeight: '600',
  },
});