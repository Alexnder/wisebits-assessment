import { writable, derived } from 'svelte/store';
import { api } from '../api';
import { conversations, resetConversationsCache } from './conversations';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
}

function createAuthStore() {
  const { subscribe, set } = writable<AuthUser | null>(null);

  return {
    subscribe,
    init() {
      if (typeof localStorage === 'undefined') {
        return;
      }

      const stored = localStorage.getItem('user');
      if (stored) {
        try {
          set(JSON.parse(stored));
        } catch {
          localStorage.removeItem('user');
          localStorage.removeItem('token');
        }
      }
    },
    async register(username: string, email: string, password: string) {
      const data = await api.post<{ access_token: string; user: AuthUser }>(
        '/auth/register',
        { username, email, password },
      );
      localStorage.setItem('token', data.access_token);
      localStorage.setItem('user', JSON.stringify(data.user));
      set(data.user);
      resetConversationsCache();
      return data.user;
    },
    async login(email: string, password: string) {
      const data = await api.post<{ access_token: string; user: AuthUser }>(
        '/auth/login',
        { email, password },
      );
      localStorage.setItem('token', data.access_token);
      localStorage.setItem('user', JSON.stringify(data.user));
      set(data.user);
      resetConversationsCache();
      return data.user;
    },
    logout() {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      set(null);
      conversations.set([]);
      resetConversationsCache();
    },
  };
}

export const authStore = createAuthStore();
export const isAuthenticated = derived(authStore, ($auth) => $auth !== null);
