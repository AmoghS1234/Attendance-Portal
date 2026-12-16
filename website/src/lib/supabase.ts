import { createClient, processLock } from '@supabase/supabase-js'

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!rawSupabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing Supabase environment variables.")
}

const useProxy =
  ((import.meta.env.PROD && import.meta.env.VITE_USE_SUPABASE_PROXY !== 'false') ||
    import.meta.env.VITE_USE_SUPABASE_PROXY === 'true') &&
  typeof window !== 'undefined'

const supabaseUrl = useProxy ? `${window.location.origin}/supabase` : rawSupabaseUrl

// Single primary Supabase client using in-process locking to prevent Navigator LockManager collisions
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    lock: processLock,
  },
})

/**
 * Isolated client factory for creating new users (e.g. faculty onboarding)
 * without overwriting the current active admin session or conflicting with Navigator locks.
 */
export const createIsolatedSignupClient = () => {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'sb-isolated-signup-auth',
      lock: async (_name, _acquireTimeout, fn) => await fn(),
    },
  })
}

// Lazy proxy for backwards compatibility that only instantiates on actual use
export const signupClient = {
  get auth() {
    return createIsolatedSignupClient().auth
  },
}

