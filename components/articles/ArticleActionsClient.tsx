"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Eye, Share2 } from "lucide-react";

interface ArticleActionsClientProps {
  slug: string;
  title: string;
  canonicalUrl: string;
  initialViewCount: number;
  isPreview?: boolean;
}

export default function ArticleActionsClient({
  slug,
  title,
  canonicalUrl,
  initialViewCount,
  isPreview = false,
}: ArticleActionsClientProps) {
  const [viewCount, setViewCount] = useState(initialViewCount);
  const [copied, setCopied] = useState(false);
  const postedSlugRef = useRef<string | null>(null);

  useEffect(() => {
    setViewCount(initialViewCount);
  }, [initialViewCount]);

  useEffect(() => {
    if (isPreview) return;
    if (postedSlugRef.current === slug) return;
    postedSlugRef.current = slug;

    let cancelled = false;
    fetch(`/api/artikel/${encodeURIComponent(slug)}/view`, { method: "POST" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { view_count?: number; views?: number };
      })
      .then((data) => {
        const nextCount = typeof data?.view_count === "number" ? data.view_count : data?.views;
        if (cancelled || typeof nextCount !== "number") return;
        setViewCount((prev) => Math.max(prev, nextCount));
      })
      .catch(() => {
        // Non-blocking analytics failure
      });

    return () => {
      cancelled = true;
    };
  }, [slug, isPreview]);

  const getShareUrl = () => {
    if (typeof window !== "undefined" && window.location?.href) {
      return window.location.href.split("?")[0] || canonicalUrl;
    }
    return canonicalUrl;
  };

  const handleCopy = async () => {
    const url = getShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const openShare = (platform: "whatsapp" | "linkedin" | "x") => {
    const url = getShareUrl();
    const encodedUrl = encodeURIComponent(url);
    const encodedTitle = encodeURIComponent(title);
    let target = "";
    if (platform === "whatsapp") {
      target = `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`;
    } else if (platform === "linkedin") {
      target = `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
    } else {
      target = `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`;
    }
    window.open(target, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
        padding: "12px 16px",
        borderRadius: "12px",
        background: "#F8FAFC",
        border: "1px solid #E2E8F0",
        marginTop: "16px",
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "7px",
          fontSize: "13px",
          fontWeight: 600,
          color: "#334155",
        }}
      >
        <Eye size={16} color="#2563EB" />
        <span>{viewCount.toLocaleString("id-ID")} kali dibaca</span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            fontSize: "12.5px",
            fontWeight: 600,
            color: "#475569",
          }}
        >
          <Share2 size={14} />
          Bagikan:
        </span>

        <button
          type="button"
          onClick={() => openShare("whatsapp")}
          style={{
            padding: "5px 10px",
            borderRadius: "8px",
            border: "1px solid #BBF7D0",
            background: "#F0FDF4",
            color: "#15803D",
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          WhatsApp
        </button>

        <button
          type="button"
          onClick={() => openShare("linkedin")}
          style={{
            padding: "5px 10px",
            borderRadius: "8px",
            border: "1px solid #BFDBFE",
            background: "#EFF6FF",
            color: "#1D4ED8",
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          LinkedIn
        </button>

        <button
          type="button"
          onClick={() => openShare("x")}
          style={{
            padding: "5px 10px",
            borderRadius: "8px",
            border: "1px solid #CBD5E1",
            background: "#FFFFFF",
            color: "#0F172A",
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          X
        </button>

        <button
          type="button"
          onClick={handleCopy}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "5px 10px",
            borderRadius: "8px",
            border: "1px solid #CBD5E1",
            background: copied ? "#ECFDF5" : "#FFFFFF",
            color: copied ? "#047857" : "#334155",
            fontSize: "12px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? "Tersalin ✓" : "Salin Link"}
        </button>
      </div>
    </div>
  );
}
