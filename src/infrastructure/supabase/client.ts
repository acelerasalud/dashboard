import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { PublicEnv } from "../env";

let client: SupabaseClient | null = null;

export function getSupabaseClient(env: PublicEnv): SupabaseClient {
  if (!client) {
    client = createClient(env.supabaseUrl, env.supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}
