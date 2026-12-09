// Supabase client (initialised from the vendored UMD bundle + supabaseConfig.js).
// If the anon key is not filled in, `supabaseReady` is false and the app falls
// back to its local-only demo behaviour.

import { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_CONFIGURED, SUPABASE_SCHEMA } from './supabaseConfig.js?v=5';

const lib = typeof window !== 'undefined' ? window.supabase : null;

export const supabaseReady = !!(SUPABASE_CONFIGURED && lib && typeof lib.createClient === 'function');

export const supabase = supabaseReady
  ? lib.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;

if (typeof window !== 'undefined') window.__supabase = supabase;

// Scoped PostgREST client: db.from('profiles') targets the `chennai` schema.
export const db = supabase ? supabase.schema(SUPABASE_SCHEMA) : null;
