// Supabase connection settings.
//
// The anon key is the PUBLIC client key (safe to ship in the browser — Row Level
// Security protects the data). Paste it below. Never put the service_role key here.
//
// You can copy both values from Supabase → Project Settings → API.

export const SUPABASE_URL = 'https://fqwisgzglzispokpbapf.supabase.co';

// Public publishable key (safe for the browser; RLS protects the data).
export const SUPABASE_ANON_KEY = 'sb_publishable_rArDlzcxZFstNdPN-EEmsw_uLSPVQRb';

// Dedicated schema (does not touch your existing public.profiles).
// You must expose it once: Project Settings → API → Exposed schemas → add `chennai`.
export const SUPABASE_SCHEMA = 'chennai';

export const SUPABASE_CONFIGURED =
  SUPABASE_URL.startsWith('https://') &&
  SUPABASE_ANON_KEY.length > 20 &&
  !SUPABASE_ANON_KEY.includes('PASTE');
