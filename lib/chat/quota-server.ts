import {
  chatLimitFor,
  guestQuotaSubjectId,
  PPH21_FREE_LIMIT,
  QUOTA_WINDOW_MS,
  quotaResetAt,
} from "@/lib/chat/quota";
import type { PlanType, QuotaStatus } from "@/lib/chat/types";
import type { createAdminClient } from "@/utils/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

export const GUEST_COOKIE = "kp_guest_id";

export function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  const match = header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

export function guestCookieHeader(guestId: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${GUEST_COOKIE}=${encodeURIComponent(guestId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`;
}

export function guestSubjectId(guestId: string): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || "local-only";
  return guestQuotaSubjectId(guestId, secret);
}

export interface SubscriptionInfo {
  active: boolean;
  planType: PlanType | null;
  expiresAt: string | null;
}

export async function getActiveSubscription(
  admin: AdminClient,
  email?: string | null
): Promise<SubscriptionInfo> {
  if (!email) {
    return { active: false, planType: null, expiresAt: null };
  }
  const { data, error } = await admin
    .from("subscriptions")
    .select("plan_type, expires_at")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();
  if (error) throw error;

  if (!data?.expires_at || new Date(data.expires_at) <= new Date()) {
    return { active: false, planType: null, expiresAt: null };
  }

  const plan =
    data.plan_type === "1_bulan" || data.plan_type === "3_bulan" || data.plan_type === "1_tahun"
      ? (data.plan_type as PlanType)
      : null;

  return {
    active: true,
    planType: plan,
    expiresAt: data.expires_at,
  };
}

export function resolveQuotaSubject(
  req: Request,
  user: { id: string } | null
): {
  subjectType: "user" | "guest";
  subjectId: string;
  setCookie?: string;
} {
  if (user) {
    return { subjectType: "user", subjectId: user.id };
  }

  let guestId = parseCookie(req.headers.get("cookie"), GUEST_COOKIE);
  let setCookie: string | undefined;
  if (!guestId) {
    guestId = crypto.randomUUID();
    setCookie = guestCookieHeader(guestId);
  }
  return {
    subjectType: "guest",
    subjectId: guestSubjectId(guestId),
    setCookie,
  };
}

export async function getChatUsage(
  admin: AdminClient,
  subjectType: "user" | "guest",
  subjectId: string
): Promise<{ used: number; oldest: Date | null }> {
  const windowStart = new Date(Date.now() - QUOTA_WINDOW_MS).toISOString();
  const { data, count, error } = await admin
    .from("usage_events")
    .select("created_at", { count: "exact" })
    .eq("subject_type", subjectType)
    .eq("subject_id", subjectId)
    .eq("event_type", "chat_message")
    .gte("created_at", windowStart)
    .order("created_at", { ascending: true })
    .limit(1);

  if (error) throw error;

  const oldestIso = data?.[0]?.created_at;
  return {
    used: count ?? 0,
    oldest: oldestIso ? new Date(oldestIso) : null,
  };
}

export async function getFeatureUsage(
  admin: AdminClient,
  subjectType: "user" | "guest",
  subjectId: string,
  eventType: "pph21_calculation"
): Promise<{ used: number }> {
  const { count, error } = await admin
    .from("usage_events")
    .select("id", { count: "exact", head: true })
    .eq("subject_type", subjectType)
    .eq("subject_id", subjectId)
    .eq("event_type", eventType);

  if (error) throw error;
  return { used: count ?? 0 };
}

function todayMakassarDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function recordUserActivity(
  admin: AdminClient,
  user: { id: string; email?: string | null } | null | undefined
): Promise<void> {
  if (!user?.id) return;
  try {
    const { error } = await admin.from("user_activity_days").upsert(
      {
        user_id: user.id,
        day: todayMakassarDate(),
        email: user.email?.trim().toLowerCase() ?? null,
      },
      { onConflict: "user_id,day", ignoreDuplicates: true }
    );
    if (error) {
      console.warn("user_activity_upsert_failed", error.message);
    }
  } catch (err) {
    console.warn("user_activity_failed", err);
  }
}

export async function recordUserLogin(
  admin: AdminClient,
  user: { id: string; email?: string | null } | null | undefined,
  method: "google" | "password" | "signup"
): Promise<void> {
  if (!user?.id) return;
  try {
    const { error } = await admin.from("usage_events").insert({
      subject_type: "user",
      subject_id: user.id,
      user_id: user.id,
      email: user.email?.trim().toLowerCase() ?? null,
      event_type: "user_login",
      metadata: { method },
    });
    if (error) {
      console.warn("user_login_log_failed", error.message);
    }
  } catch (err) {
    console.warn("user_login_log_exception", err);
  }
  await recordUserActivity(admin, user);
}

export async function buildQuotaSnapshot(
  admin: AdminClient,
  params: {
    user: { id: string; email?: string | null } | null;
    subjectType: "user" | "guest";
    subjectId: string;
  }
): Promise<QuotaStatus> {
  const subscription = params.user
    ? await getActiveSubscription(admin, params.user.email)
    : { active: false, planType: null, expiresAt: null };

  const [chatUsage, calcUsage] = await Promise.all([
    getChatUsage(admin, params.subjectType, params.subjectId),
    getFeatureUsage(admin, params.subjectType, params.subjectId, "pph21_calculation"),
  ]);

  if (subscription.active) {
    return {
      tier: "pro",
      plan: subscription.planType,
      expiresAt: subscription.expiresAt,
      chat: {
        limit: null,
        used: chatUsage.used,
        remaining: null,
        resetAt: null,
      },
      calculator: {
        limit: null,
        used: calcUsage.used,
        remaining: null,
      },
    };
  }

  const chatLimit = chatLimitFor(params.subjectType);
  return {
    tier: params.subjectType === "guest" ? "guest" : "free",
    plan: null,
    expiresAt: null,
    chat: {
      limit: chatLimit,
      used: chatUsage.used,
      remaining: Math.max(0, chatLimit - chatUsage.used),
      resetAt: quotaResetAt(chatUsage.oldest),
    },
    calculator: {
      limit: PPH21_FREE_LIMIT,
      used: calcUsage.used,
      remaining: Math.max(0, PPH21_FREE_LIMIT - calcUsage.used),
    },
  };
}
