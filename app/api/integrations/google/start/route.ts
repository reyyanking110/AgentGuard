import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { HttpError, requireUser, routeError } from "@/lib/server/auth";

export async function GET(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const agentId = z.string().uuid().optional().parse(new URL(request.url).searchParams.get("agentId") || undefined);
    if (agentId) {
      const { data, error } = await supabase.from("agentguard_agents").select("id").eq("id", agentId).eq("user_id", user.id).maybeSingle();
      if (error || !data) throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found.");
    }
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) throw new HttpError(503, "GOOGLE_OAUTH_NOT_CONFIGURED", "Google OAuth server credentials are not configured.");
    const origin = new URL(request.url).origin;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${origin}/api/integrations/google/callback`;
    const state = randomBytes(24).toString("base64url");
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const scopes = process.env.GOOGLE_OAUTH_SCOPES || "openid email profile https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/drive.readonly";
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", scopes);
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge", challenge);
    url.searchParams.set("code_challenge_method", "S256");
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent");
    const response = NextResponse.redirect(url);
    const cookieStore = await cookies();
    cookieStore.set("agentguard_google_oauth", JSON.stringify({ state, verifier, agentId: agentId || null, userId: user.id }), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return response;
  } catch (error) {
    return routeError(error);
  }
}
