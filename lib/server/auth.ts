import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { ZodError } from "zod";
import { getAuthenticatedUser, createServiceSupabaseClient, SupabaseConfigurationError } from "@/lib/supabase/server";
import type { SessionUser } from "@/lib/types";

export class HttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
  }
}

export interface AuthenticatedUser {
  id: string;
  user: User;
  supabase: Awaited<ReturnType<typeof getAuthenticatedUser>> extends infer T
    ? T extends { supabase: infer S } ? S : never
    : never;
}

export function toSessionUser(user: User): SessionUser {
  const metadata = user.user_metadata || {};
  return {
    id: user.id,
    email: user.email || "",
    name: metadata.full_name || metadata.name || user.email?.split("@")[0] || "AgentGuard user",
  };
}

export async function requireUser() {
  try {
    const result = await getAuthenticatedUser();
    if (!result) throw new HttpError(401, "AUTH_REQUIRED", "Authentication required.");
    return result;
  } catch (error) {
    if (error instanceof SupabaseConfigurationError) {
      throw new HttpError(503, "SUPABASE_NOT_CONFIGURED", "Supabase is not configured for this deployment.");
    }
    throw error;
  }
}

export function requireServiceClient() {
  try {
    return createServiceSupabaseClient();
  } catch (error) {
    if (error instanceof SupabaseConfigurationError) {
      throw new HttpError(503, "SERVER_SECRETS_NOT_CONFIGURED", "Server-only Supabase credentials are not configured.");
    }
    throw error;
  }
}

export function routeError(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json({
      error: "Please check the request fields.",
      code: "VALIDATION_ERROR",
      issues: error.issues.map((issue) => ({ path: issue.path, message: issue.message })),
    }, { status: 400 });
  }
  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  }
  // Do not serialize upstream errors: they can contain credentials or URLs.
  console.error("AgentGuard request failed", error instanceof Error ? error.name : "UnknownError");
  return NextResponse.json({ error: "The request could not be completed.", code: "INTERNAL_ERROR" }, { status: 500 });
}
