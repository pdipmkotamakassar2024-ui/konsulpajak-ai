"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { headingAnchorId } from "@/lib/articles/helpers";

function flattenText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join("");
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return flattenText(props.children);
  }
  return "";
}

export default function ArticleMarkdown({ markdown }: { markdown: string }) {
  const usedHeadingIds = new Map<string, number>();

  const nextHeadingId = (children: React.ReactNode) => {
    const rawText = flattenText(children).trim();
    const base = headingAnchorId(rawText || "bagian");
    const count = usedHeadingIds.get(base) ?? 0;
    usedHeadingIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  return (
    <div className="article-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h2: ({ children }) => {
            const id = nextHeadingId(children);
            return (
              <h2
                id={id}
                style={{
                  fontSize: "21px",
                  fontWeight: 700,
                  color: "#0F172A",
                  marginTop: "32px",
                  marginBottom: "12px",
                  lineHeight: 1.35,
                  scrollMarginTop: "88px",
                }}
              >
                {children}
              </h2>
            );
          },
          h3: ({ children }) => {
            const id = nextHeadingId(children);
            return (
              <h3
                id={id}
                style={{
                  fontSize: "17.5px",
                  fontWeight: 700,
                  color: "#1E293B",
                  marginTop: "24px",
                  marginBottom: "10px",
                  lineHeight: 1.4,
                  scrollMarginTop: "88px",
                }}
              >
                {children}
              </h3>
            );
          },
          p: ({ children }) => (
            <p
              style={{
                fontSize: "15.5px",
                lineHeight: 1.85,
                color: "#334155",
                margin: "0 0 14px",
              }}
            >
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul
              style={{
                paddingLeft: "22px",
                margin: "8px 0 16px",
                color: "#334155",
                fontSize: "15px",
                lineHeight: 1.8,
              }}
            >
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol
              style={{
                paddingLeft: "22px",
                margin: "8px 0 16px",
                color: "#334155",
                fontSize: "15px",
                lineHeight: 1.8,
              }}
            >
              {children}
            </ol>
          ),
          li: ({ children }) => <li style={{ marginBottom: "6px" }}>{children}</li>,
          a: ({ href, children }) => {
            const safeHref = typeof href === "string" ? href : "#";
            const isExternal = safeHref.startsWith("http");
            return (
              <a
                href={safeHref}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noopener noreferrer" : undefined}
                style={{ color: "#2563EB", textDecoration: "underline", fontWeight: 500 }}
              >
                {children}
              </a>
            );
          },
          img: ({ src, alt }) => {
            const srcStr = typeof src === "string" ? src : "";
            if (!srcStr) return null;
            return (
              <figure style={{ margin: "20px 0" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={srcStr}
                  alt={alt || "Ilustrasi artikel"}
                  loading="lazy"
                  style={{
                    width: "100%",
                    maxHeight: "460px",
                    objectFit: "cover",
                    borderRadius: "12px",
                    border: "1px solid #E2E8F0",
                  }}
                />
                {alt && (
                  <figcaption
                    style={{
                      fontSize: "12.5px",
                      color: "#64748B",
                      marginTop: "6px",
                      textAlign: "center",
                    }}
                  >
                    {alt}
                  </figcaption>
                )}
              </figure>
            );
          },
          table: ({ children }) => (
            <div style={{ overflowX: "auto", margin: "18px 0" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "14px",
                  border: "1px solid #E2E8F0",
                }}
              >
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th
              style={{
                background: "#F1F5F9",
                color: "#0F172A",
                fontWeight: 700,
                padding: "10px 12px",
                border: "1px solid #E2E8F0",
                textAlign: "left",
              }}
            >
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td
              style={{
                padding: "9px 12px",
                border: "1px solid #E2E8F0",
                color: "#334155",
              }}
            >
              {children}
            </td>
          ),
          blockquote: ({ children }) => {
            const raw = flattenText(children);
            const isNote = raw.includes("[!NOTE]");
            const isWarning = raw.includes("[!WARNING]");
            const isImportant = raw.includes("[!IMPORTANT]");

            if (isNote || isWarning || isImportant) {
              const bg = isWarning ? "#FFFBEB" : isImportant ? "#ECFDF5" : "#EFF6FF";
              const border = isWarning ? "#F59E0B" : isImportant ? "#10B981" : "#3B82F6";
              const titleColor = isWarning ? "#B45309" : isImportant ? "#047857" : "#1D4ED8";
              const label = isWarning ? "⚠️ Perhatian" : isImportant ? "📌 Penting" : "💡 Catatan";
              const cleanText = raw.replace(/\[!(NOTE|WARNING|IMPORTANT)\]\s*/g, "");

              return (
                <div
                  style={{
                    background: bg,
                    borderLeft: `4px solid ${border}`,
                    borderRadius: "0 12px 12px 0",
                    padding: "14px 16px",
                    margin: "18px 0",
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: "13.5px", color: titleColor, marginBottom: "6px" }}>
                    {label}
                  </div>
                  <div style={{ fontSize: "14.5px", lineHeight: 1.75, color: "#1E293B" }}>
                    {cleanText}
                  </div>
                </div>
              );
            }

            return (
              <blockquote
                style={{
                  borderLeft: "4px solid #CBD5E1",
                  padding: "8px 16px",
                  margin: "16px 0",
                  color: "#475569",
                  background: "#F8FAFC",
                  borderRadius: "0 8px 8px 0",
                  fontStyle: "italic",
                }}
              >
                {children}
              </blockquote>
            );
          },
          code: ({ children }) => (
            <code
              style={{
                background: "#F1F5F9",
                padding: "2px 6px",
                borderRadius: "5px",
                fontSize: "13.5px",
                color: "#0F172A",
              }}
            >
              {children}
            </code>
          ),
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
