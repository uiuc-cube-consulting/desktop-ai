// The one Supabase client. It only ever has the ANON key: Row-Level Security in
// supabase/migrations is what protects data, not this file.
import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { secrets } from './native';

/** Session tokens go to the OS keychain, not localStorage. */
const keychainStorage: SupportedStorage = {
  getItem: (key) => secrets.get(`supabase:${key}`),
  setItem: (key, value) => secrets.set(`supabase:${key}`, value),
  removeItem: (key) => secrets.remove(`supabase:${key}`),
};

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && anonKey);

export const supabase = createClient<Database>(
  url || 'http://127.0.0.1:54321',
  anonKey || 'missing-anon-key',
  {
    auth: {
      storage: keychainStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  },
);

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
export type Enums<T extends keyof Database['public']['Enums']> = Database['public']['Enums'][T];
