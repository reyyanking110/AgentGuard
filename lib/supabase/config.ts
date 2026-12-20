export interface PublicSupabaseConfig {
  url: string;
  publishableKey: string;
}

/** Only publishable configuration is shared with browser code. */
export function getPublicSupabaseConfig(): PublicSupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

export function hasPublicSupabaseConfig() {
  return Boolean(getPublicSupabaseConfig());
}
