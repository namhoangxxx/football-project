import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
    fetchUserProfile,
    getDisplayName,
    saveUserProfile,
    UserProfile,
} from '../services/profileService';
import { useAuth } from './AuthContext';

interface UserProfileContextValue {
  profile: UserProfile | null;
  displayName: string;
  defaultLeague: string;
  updateProfile: (nickname: string, defaultLeague: string) => Promise<void>;
}

const UserProfileContext = createContext<UserProfileContextValue>({
  profile: null,
  displayName: 'Thành viên',
  defaultLeague: 'ALL',
  updateProfile: async () => {},
});

export const UserProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    let active = true;
    if (!user?.id) {
      setProfile(null);
      return;
    }

    fetchUserProfile(user.id)
      .then((res) => {
        if (active) setProfile(res);
      })
      .catch((err) => console.error('Lỗi tải hồ sơ thành viên:', err));

    return () => {
      active = false;
    };
  }, [user?.id]);

  const updateProfile = useCallback(
    async (nickname: string, defaultLeague: string) => {
      if (!user?.id) return;
      const saved = await saveUserProfile(user.id, nickname, defaultLeague);
      setProfile(saved);
    },
    [user?.id]
  );

  const displayName = getDisplayName(profile?.nickname, user?.email, user?.id);
  const defaultLeague = profile?.default_league || 'ALL';

  return (
    <UserProfileContext.Provider
      value={{ profile, displayName, defaultLeague, updateProfile }}
    >
      {children}
    </UserProfileContext.Provider>
  );
};

export const useUserProfile = () => useContext(UserProfileContext);