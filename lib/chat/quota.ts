import { createHmac } from "node:crypto";
import { FREE_CHAT_LIMIT, GUEST_CHAT_LIMIT, PPH21_FREE_LIMIT } from "./types";

export { FREE_CHAT_LIMIT, GUEST_CHAT_LIMIT, PPH21_FREE_LIMIT };

export const QUOTA_WINDOW_MS = 24 * 60 * 60 * 1000;

export function chatLimitFor(subjectType: "user" | "guest"): number {
  return subjectType === "guest" ? GUEST_CHAT_LIMIT : FREE_CHAT_LIMIT;
}

export function isFreeQuotaExceeded(usedCount: number, limit = FREE_CHAT_LIMIT): boolean {
  return usedCount >= limit;
}

export function quotaResetAt(oldestEventInWindow: Date | null): string | null {
  if (!oldestEventInWindow || Number.isNaN(oldestEventInWindow.getTime())) {
    return null;
  }
  return new Date(oldestEventInWindow.getTime() + QUOTA_WINDOW_MS).toISOString();
}

export function guestQuotaSubjectId(guestId: string, secret: string): string {
  return createHmac("sha256", secret).update(`guest:${guestId}`).digest("hex");
}
