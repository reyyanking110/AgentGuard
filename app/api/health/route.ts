import { NextResponse } from "next/server";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    supabaseConfigured: Boolean(getPublicSupabaseConfig()),
    serverSecretsConfigured: Boolean(
      (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY) && process.env.AGENTGUARD_ENCRYPTION_KEY,
    ),
  });
}
