export interface ChatAttachment {
  name: string;
  type: string;
  size: number;
  data: string;
}

export interface ChatSummary {
  id: string;
  title: string;
  created_at?: string;
  updated_at?: string;
}

export interface StoredChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at?: string;
}

export type PlanType = "1_bulan" | "3_bulan" | "1_tahun";

export type QuotaTier = "guest" | "free" | "pro";

export const GUEST_CHAT_LIMIT = 3;
export const FREE_CHAT_LIMIT = 5;
export const PPH21_FREE_LIMIT = 1;

export interface QuotaStatus {
  tier: QuotaTier;
  plan: PlanType | null;
  expiresAt: string | null;
  chat: {
    limit: number | null;
    used: number;
    remaining: number | null;
    resetAt: string | null;
  };
  calculator: {
    limit: number | null;
    used: number;
    remaining: number | null;
  };
}

export interface QuotaExhaustedPayload {
  code: "quota_exhausted";
  tier: "guest" | "free";
  limit: number;
  used: number;
  resetAt: string | null;
}

export function formatPlanLabel(plan: PlanType | null | undefined): string {
  if (plan === "1_bulan") return "1 Bulan";
  if (plan === "3_bulan") return "3 Bulan";
  if (plan === "1_tahun") return "1 Tahun";
  return "Pro";
}
