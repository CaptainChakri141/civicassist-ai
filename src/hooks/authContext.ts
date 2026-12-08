import { createContext } from 'react';
import type { UserProfile, UserRole } from '../types/domain';

export interface AuthContextValue {
  userProfile: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  sendPhoneOtp: (phone: string) => Promise<{ error?: string }>;
  verifyPhoneOtp: (phone: string, token: string) => Promise<{ error?: string }>;
  signInStaffEmail: (email: string, password: string) => Promise<{ error?: string }>;
  enableLocalDevStaffPreview: (role?: UserRole) => void;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
