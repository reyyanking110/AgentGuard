import { NextResponse, type NextRequest } from "next/server";
import { createUserSupabaseClient } from "@/lib/supabase/server";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  if (!getPublicSupabaseConfig()) return NextResponse.redirect(`${origin}/?auth=configuration_required`);
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(`${origin}/?auth=missing_code`);
  try {
    const supabase = await createUserSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(`${origin}/?auth=exchange_failed`);
    return NextResponse.redirect(`${origin}/`);
  } catch {
    return NextResponse.redirect(`${origin}/?auth=exchange_failed`);
  }
}
