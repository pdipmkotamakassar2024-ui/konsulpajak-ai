export type AIProvider = "groq" | "google" | "google-pro";

export const GEMINI_MODEL_ID = "gemini-2.5-flash";
export const GEMINI_PRO_MODEL_ID = "gemini-2.5-pro";
export const GROQ_MODEL_ID = "openai/gpt-oss-120b";
export const GROQ_RESEARCH_MODEL_ID = "groq/compound";

export interface ProviderChainOptions {
  groqApiKey?: string;
  googleApiKey?: string;
  hasImages?: boolean;
  complex?: boolean;
  subscribed?: boolean;
  wantLiveResearch?: boolean;
}

const COMPLEX_TAX_PATTERNS = [
  /\b(sp2dk|lhp2dk|bap2dk)\b/i,
  /\b(klarifikasi kpp|account representative|AR)\b/i,
  /\b(pemeriksaan|keberatan|banding|gugatan|sengketa|restitusi|pembetulan spt|pengungkapan ketidakbenaran)\b/i,
  /\b(skpkb|skplb|skpn|stp|transfer pricing|coretax error)\b/i,
  /\b(sanksi|denda|bunga|analisis dokumen)\b/i,
];

export function isComplexTaxQuestion(query: string): boolean {
  const normalized = query.replace(/\s+/g, " ").trim();
  return COMPLEX_TAX_PATTERNS.some((pattern) => pattern.test(normalized));
}

/**
 * Selects provider execution order for a chat request.
 * - Image/scanned-PDF attachments require Gemini (with Pro upgrade when complex/Pro).
 * - Time-sensitive web-research questions keep Groq Compound first when available.
 * - Complex tax analysis (SP2DK, disputes, etc.) or Pro subscribers route to gemini-2.5-pro first,
 *   automatically falling back to gemini-2.5-flash and Groq.
 */
export function resolveProviderChain({
  groqApiKey,
  googleApiKey,
  hasImages = false,
  complex = false,
  subscribed = false,
  wantLiveResearch = false,
}: ProviderChainOptions): AIProvider[] {
  const hasGroq = Boolean(groqApiKey?.trim());
  const hasGoogle = Boolean(googleApiKey?.trim());

  if (hasImages) {
    if (!hasGoogle) return [];
    return complex || subscribed ? ["google-pro", "google"] : ["google"];
  }

  if (wantLiveResearch) {
    const chain: AIProvider[] = [];
    if (hasGroq) chain.push("groq");
    if (hasGoogle) chain.push("google");
    return chain;
  }

  if (complex || subscribed) {
    const chain: AIProvider[] = [];
    if (hasGoogle) chain.push("google-pro", "google");
    if (hasGroq) chain.push("groq");
    return chain;
  }

  const chain: AIProvider[] = [];
  if (hasGroq) chain.push("groq");
  if (hasGoogle) chain.push("google");
  return chain;
}

const LIVE_RESEARCH_PATTERNS = [
  /\b(terbaru|terkini|sekarang|saat ini|hari ini|update|sudah berlaku|masih berlaku|aturan baru|pmk terbaru|tahun 2026)\b/i,
  /\b(kapan|batas|tenggat|deadline)\b.*\b(lapor|bayar|setor|pelaporan|pembayaran)\b/i,
  /\b(berita|pengumuman|siaran pers|ditunjuk|penunjukan)\b/i,
  /\b(per-\d+|se-\d+|pmk\s*\d+)\b/i,
  /\b(20(?:2[6-9]|[3-9]\d))\b/,
];

/**
 * Uses Groq Compound only when live web research is materially useful. This
 * protects the much smaller Compound daily quota while keeping current-law
 * questions grounded in fresh sources.
 */
export function shouldUseLiveResearch(query: string) {
  const normalized = query.replace(/\s+/g, " ").trim();
  return LIVE_RESEARCH_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function selectGroqModel(query: string) {
  return shouldUseLiveResearch(query) ? GROQ_RESEARCH_MODEL_ID : GROQ_MODEL_ID;
}

export function getGroqGenerationSettings() {
  return {
    temperature: 0.2,
    maxOutputTokens: 4_096,
  };
}

export function getGeminiGenerationSettings() {
  return {
    temperature: 0.2,
    maxOutputTokens: 4_096,
    providerOptions: {
      google: {
        thinkingConfig: {
          thinkingBudget: 2_048,
          includeThoughts: false,
        },
      },
    },
  };
}

export function getGeminiProGenerationSettings() {
  return {
    temperature: 0.2,
    maxOutputTokens: 8_192,
    providerOptions: {
      google: {
        thinkingConfig: {
          thinkingBudget: 4_096,
          includeThoughts: false,
        },
      },
    },
  };
}
