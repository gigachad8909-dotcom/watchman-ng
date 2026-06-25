// Watchman-NG Frontend - Auth Store
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'analyst';
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isAdmin: false,

      login: async (email: string, password: string) => {
        const res = await fetch('http://localhost:4000/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Login failed');
        }

        const data = await res.json();
        const { token, user } = data.data;

        set({
          token,
          user,
          isAuthenticated: true,
          isAdmin: user.role === 'admin'
        });
      },

      logout: () => {
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isAdmin: false
        });
      },

      checkAuth: async () => {
        const { token } = get();
        if (!token) return;

        try {
          const res = await fetch('http://localhost:4000/api/auth/me', {
            headers: { Authorization: `Bearer ${token}` }
          });

          if (!res.ok) {
            get().logout();
            return;
          }

          const data = await res.json();
          set({
            user: data.data,
            isAuthenticated: true,
            isAdmin: data.data.role === 'admin'
          });
        } catch (err) {
          get().logout();
        }
      }
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ token: state.token, user: state.user })
    }
  )
);
