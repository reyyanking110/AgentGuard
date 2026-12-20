import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { HttpError, requireUser, requireServiceClient, routeError } from "@/lib/server/auth";
import { encryptJson } from "@/lib/server/encryption";

interface OAuthTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  try {
    const { supabase, user } = await requireUser();
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) throw new HttpError(503, "GOOGLE_OAUTH_NOT_CONFIGURED", "Google OAuth is not configured.");
    const cookieStore = await cookies();
    const raw = cookieStore.get("agentguard_google_oauth")?.value;
    if (!raw) throw new HttpError(400, "OAUTH_STATE_MISSING", "OAuth state is missing or expired.");
    const saved = z.object({ state: z.string(), verifier: z.string(), agentId: z.string().uuid().nullable(), userId: z.string().uuid() }).parse(JSON.parse(raw));
    if (saved.userId !== user.id) throw new HttpError(400, "OAUTH_USER_MISMATCH", "OAuth state belongs to a different signed-in user.");
    const state = request.nextUrl.searchParams.get("state");
    const code = request.nextUrl.searchParams.get("code");
    if (!state || state !== saved.state || !code) throw new HttpError(400, "OAUTH_STATE_MISMATCH", "OAuth state could not be verified.");
    if (saved.agentId) {
      const { data, error } = await supabase.from("agentguard_agents").select("id").eq("id", saved.agentId).eq("user_id", user.id).maybeSingle();
      if (error || !data) throw new HttpError(404, "AGENT_NOT_FOUND", "Agent not found.");
    }
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${origin}/api/integrations/google/callback`;
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
        code_verifier: saved.verifier,
      }),
      cache: "no-store",
    });
    if (!tokenResponse.ok) throw new HttpError(400, "OAUTH_EXCHANGE_FAILED", "Google token exchange failed.");
    const tokens = await tokenResponse.json() as OAuthTokenResponse;
    if (!tokens.access_token) throw new HttpError(400, "OAUTH_EXCHANGE_FAILED", "Google returned no access token.");
    const envelope = encryptJson({
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token || null,
      expiresAt: tokens.expires_in ? Date.now() + tokens.expires_in * 1000 : null,
      scope: tokens.scope || "",
      tokenType: tokens.token_type || "Bearer",
    });
    const service = requireServiceClient();
    const { error: credentialError } = await service.from("agentguard_integration_credentials").insert({
      user_id: user.id,
      agent_id: saved.agentId,
      provider: "google",
      scopes: (tokens.scope || "").split(" ").filter(Boolean),
      ciphertext: envelope.ciphertext,
      iv: envelope.iv,
      auth_tag: envelope.authTag,
      key_id: envelope.keyId,
      status: "active",
    });
    if (credentialError) throw new HttpError(500, "DATABASE_ERROR", "Encrypted credential could not be saved.");
    if (saved.agentId) {
      const { error: agentError } = await service.from("agentguard_agents").update({
        status: "active",
        updated_at: new Date().toISOString(),
      }).eq("id", saved.agentId).eq("user_id", user.id);
      if (agentError) throw new HttpError(500, "DATABASE_ERROR", "Agent could not be activated.");
    }
    const response = NextResponse.redirect(`${origin}/?integration=google&status=connected`);
    response.cookies.set("agentguard_google_oauth", "", { httpOnly: true, path: "/", maxAge: 0 });
    return response;
  } catch (error) {
    if (error instanceof HttpError && [400, 401, 404].includes(error.status)) {
      const response = NextResponse.redirect(`${origin}/?integration=google&status=error`);
      response.cookies.set("agentguard_google_oauth", "", { httpOnly: true, path: "/", maxAge: 0 });
      return response;
    }
    return routeError(error);
  }
}
