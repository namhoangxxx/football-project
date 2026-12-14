import React from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface UserTopBarProps {
  displayName?: string;
  email?: string | null;
  isAuthenticated: boolean;
  onSignOut: () => void;
  onRequireAuth: () => void;
  onOpenProfile: () => void;
  onOpenLeaderboard: () => void;
}

export const UserTopBar: React.FC<UserTopBarProps> = ({
  displayName,
  email,
  isAuthenticated,
  onSignOut,
  onRequireAuth,
  onOpenProfile,
  onOpenLeaderboard,
}) => {
  const handleConfirmSignOut = () => {
    Alert.alert('Đăng xuất', `Bạn muốn đăng xuất khỏi tài khoản ${email}?`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: onSignOut },
    ]);
  };

  return (
    <View style={styles.userBar}>
      {isAuthenticated ? (
        <TouchableOpacity
          style={styles.profileTrigger}
          activeOpacity={0.75}
          onPress={onOpenProfile}
        >
          <View style={styles.memberBadge}>
            <Text style={styles.memberBadgeText}>Hồ sơ</Text>
          </View>
          <Text style={styles.userEmailText} numberOfLines={1}>
            {displayName || email}
          </Text>
        </TouchableOpacity>
      ) : (
        <Text style={styles.guestText} numberOfLines={1}>
          Chế độ Khách (Guest)
        </Text>
      )}

      <View style={styles.rightActions}>
        <TouchableOpacity
          style={styles.rankBtn}
          activeOpacity={0.75}
          onPress={onOpenLeaderboard}
        >
          <Text style={styles.rankBtnText}>🏆 BXH</Text>
        </TouchableOpacity>

        {isAuthenticated ? (
          <TouchableOpacity
            style={styles.logoutBtn}
            activeOpacity={0.75}
            onPress={handleConfirmSignOut}
          >
            <Text style={styles.logoutBtnText}>Thoát</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.loginPromptBtn}
            activeOpacity={0.75}
            onPress={onRequireAuth}
          >
            <Text style={styles.loginPromptBtnText}>Đăng nhập</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  userBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#181818',
    borderBottomWidth: 1,
    borderBottomColor: '#262626',
  },
  profileTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
    gap: 7,
  },
  memberBadge: {
    backgroundColor: '#00E67622',
    borderWidth: 1,
    borderColor: '#00E676',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  memberBadgeText: { color: '#00E676', fontSize: 10, fontWeight: '800' },
  userEmailText: { color: '#E2E8F0', fontSize: 12, fontWeight: '700', flex: 1 },
  guestText: { color: '#94A3B8', fontSize: 12, fontWeight: '600', flex: 1, marginRight: 8 },
  rightActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rankBtn: {
    backgroundColor: '#FACC151E',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FACC1566',
  },
  rankBtnText: { color: '#FACC15', fontSize: 11, fontWeight: '800' },
  logoutBtn: {
    backgroundColor: '#262626',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#333333',
  },
  logoutBtnText: { color: '#FCA5A5', fontSize: 11, fontWeight: '700' },
  loginPromptBtn: {
    backgroundColor: '#00E676',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 6,
  },
  loginPromptBtnText: { color: '#0A140E', fontSize: 11, fontWeight: '800' },
});