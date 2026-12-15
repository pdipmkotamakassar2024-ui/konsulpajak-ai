"use client";

import Link from "next/link";
import type { QuotaExhaustedPayload } from "@/lib/chat/types";

function formatResetTime(resetAt: string | null): string | null {
  if (!resetAt) return null;
  const date = new Date(resetAt);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Makassar",
  }).format(date);
}

export default function QuotaExhaustedCard({
  notice,
  onDismiss,
}: {
  notice: QuotaExhaustedPayload;
  onDismiss?: () => void;
}) {
  const isGuest = notice.tier === "guest";
  const resetFormatted = formatResetTime(notice.resetAt);

  return (
    <div className="messages-container" style={{ paddingTop: "8px", paddingBottom: "8px" }}>
      <div className="message-row">
        <div className="message-ai" role="status" aria-live="polite">
          <div className="message-ai-avatar">AI</div>
          <div className="message-ai-content">
            <div className="message-ai-name">
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
              KonsulPajak AI
            </div>

            <div
              style={{
                borderRadius: "14px",
                border: "1px solid var(--border-blue)",
                background: "var(--bg-surface)",
                padding: "16px 18px",
                boxShadow: "0 4px 16px rgba(37, 99, 235, 0.08)",
              }}
            >
              <div
                style={{
                  fontSize: "15px",
                  fontWeight: 700,
                  color: "var(--text-primary)",
                  marginBottom: "6px",
                }}
              >
                {isGuest ? "Kuota tamu gratis Anda habis" : "Kuota pertanyaan gratis Anda habis"}
              </div>
              <p
                style={{
                  fontSize: "13.5px",
                  lineHeight: 1.6,
                  color: "var(--text-secondary)",
                  margin: 0,
                }}
              >
                {isGuest ? (
                  <>
                    Anda sudah memakai <strong>{notice.used} dari {notice.limit} pertanyaan gratis</strong> sebagai tamu dalam 24 jam terakhir.{" "}
                    {resetFormatted ? `Kuota tamu pulih sekitar ${resetFormatted} WITA. ` : ""}
                    Masuk dengan Google untuk langsung mendapat <strong>5 pertanyaan/24 jam</strong> atau berlangganan Pro untuk tanya tanpa batas.
                  </>
                ) : (
                  <>
                    Anda sudah memakai <strong>{notice.used} dari {notice.limit} pertanyaan gratis</strong> dalam 24 jam terakhir.{" "}
                    {resetFormatted ? `Kuota gratis pulih sekitar ${resetFormatted} WITA. ` : ""}
                    Berlangganan Pro mulai <strong>Rp49.000/bulan</strong> untuk konsultasi AI tanpa batas dan akses Kalkulator PPh 21 unlimited.
                  </>
                )}
              </p>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "10px",
                  marginTop: "14px",
                }}
              >
                <Link
                  href="/harga"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "9px 16px",
                    borderRadius: "10px",
                    background: "linear-gradient(135deg, #3B82F6, #2563EB)",
                    color: "#FFFFFF",
                    fontSize: "13px",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  Berlangganan Pro
                </Link>

                {isGuest && (
                  <Link
                    href="/login"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "9px 14px",
                      borderRadius: "10px",
                      border: "1px solid var(--border)",
                      background: "var(--bg-surface-2)",
                      color: "var(--text-primary)",
                      fontSize: "13px",
                      fontWeight: 600,
                      textDecoration: "none",
                    }}
                  >
                    Login Google (dapat 5 kuota)
                  </Link>
                )}

                {onDismiss && (
                  <button
                    type="button"
                    onClick={onDismiss}
                    style={{
                      marginLeft: "auto",
                      background: "transparent",
                      border: 0,
                      color: "var(--text-muted)",
                      fontSize: "12.5px",
                      cursor: "pointer",
                      padding: "4px 6px",
                    }}
                  >
                    Tutup
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
