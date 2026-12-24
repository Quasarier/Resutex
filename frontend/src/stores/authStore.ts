import { create } from 'zustand';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;
  isInitialized: boolean;
  setSession: (accessToken: string, user: UserProfile) => void;
  updateUser: (user: UserProfile) => void;
  clearSession: () => void;
  setInitialized: (initialized: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isInitialized: false,
  setSession: (accessToken, user) => set({ accessToken, user, isInitialized: true }),
  updateUser: (user) => set({ user }),
  clearSession: () => set({ accessToken: null, user: null, isInitialized: true }),
  setInitialized: (initialized) => set({ isInitialized: initialized }),
}));
