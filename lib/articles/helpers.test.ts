import { describe, expect, it } from "vitest";
import {
  estimateReadingMinutes,
  extractTocFromMarkdown,
  headingAnchorId,
  normalizeTags,
  sanitizeImageUrl,
  slugifyTitle,
} from "./helpers";

describe("article helpers", () => {
  it("slugifies Indonesian titles cleanly", () => {
    expect(slugifyTitle("Cara Menanggapi SP2DK Terbaru: PMK 111/2025!")).toBe(
      "cara-menanggapi-sp2dk-terbaru-pmk-111-2025"
    );
    expect(slugifyTitle("   ")).toBe("artikel-pajak");
  });

  it("extracts H2 and H3 TOC items with deterministic anchors", () => {
    const md = "## Apa Itu SP2DK?\n\nParagraf.\n\n### Tenggat 14 Hari\n\n## Apa Itu SP2DK?\n";
    const toc = extractTocFromMarkdown(md);
    expect(toc).toEqual([
      { id: headingAnchorId("Apa Itu SP2DK?"), text: "Apa Itu SP2DK?", level: 2 },
      { id: headingAnchorId("Tenggat 14 Hari"), text: "Tenggat 14 Hari", level: 3 },
      { id: `${headingAnchorId("Apa Itu SP2DK?")}-2`, text: "Apa Itu SP2DK?", level: 2 },
    ]);
  });

  it("sanitizes image URLs and tags safely", () => {
    expect(sanitizeImageUrl("https://cdn.example.com/a.jpg")).toBe("https://cdn.example.com/a.jpg");
    expect(sanitizeImageUrl("/logo-icon.jpeg")).toBe("/logo-icon.jpeg");
    expect(sanitizeImageUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeImageUrl("http://insecure.example.com/a.jpg")).toBeNull();
    expect(normalizeTags("SP2DK, Coretax, sp2dk, UMKM")).toEqual(["SP2DK", "Coretax", "UMKM"]);
  });

  it("estimates at least 1 minute reading time", () => {
    expect(estimateReadingMinutes("singkat")).toBe(1);
    expect(estimateReadingMinutes(Array(450).fill("pajak").join(" "))).toBe(3);
  });
});
