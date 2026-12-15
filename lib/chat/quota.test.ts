import { describe, expect, it } from "vitest";
import {
  FREE_CHAT_LIMIT,
  GUEST_CHAT_LIMIT,
  PPH21_FREE_LIMIT,
  QUOTA_WINDOW_MS,
  chatLimitFor,
  guestQuotaSubjectId,
  isFreeQuotaExceeded,
  quotaResetAt,
} from "./quota";

describe("free and guest quota", () => {
  it("uses 3 prompts for guests and 5 prompts for logged-in free users", () => {
    expect(GUEST_CHAT_LIMIT).toBe(3);
    expect(FREE_CHAT_LIMIT).toBe(5);
    expect(PPH21_FREE_LIMIT).toBe(1);
    expect(chatLimitFor("guest")).toBe(3);
    expect(chatLimitFor("user")).toBe(5);
  });

  it("blocks exactly at the configured quota limit", () => {
    expect(isFreeQuotaExceeded(FREE_CHAT_LIMIT - 1)).toBe(false);
    expect(isFreeQuotaExceeded(FREE_CHAT_LIMIT)).toBe(true);
    expect(isFreeQuotaExceeded(GUEST_CHAT_LIMIT - 1, GUEST_CHAT_LIMIT)).toBe(false);
    expect(isFreeQuotaExceeded(GUEST_CHAT_LIMIT, GUEST_CHAT_LIMIT)).toBe(true);
  });

  it("calculates rolling 24h reset timestamp from the oldest event", () => {
    const oldest = new Date("2026-12-16T01:00:00.000Z");
    expect(quotaResetAt(null)).toBeNull();
    expect(quotaResetAt(oldest)).toBe(new Date(oldest.getTime() + QUOTA_WINDOW_MS).toISOString());
  });
});

describe("guestQuotaSubjectId", () => {
  it("keeps quota isolated per guest cookie", () => {
    const secret = "server-secret";
    const firstGuest = guestQuotaSubjectId("guest-a", secret);

    expect(firstGuest).toBe(guestQuotaSubjectId("guest-a", secret));
    expect(firstGuest).not.toBe(guestQuotaSubjectId("guest-b", secret));
    expect(firstGuest).not.toContain("guest-a");
  });
});
