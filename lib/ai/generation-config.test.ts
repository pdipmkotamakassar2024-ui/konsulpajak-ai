import { describe, expect, it } from "vitest";
import {
  GEMINI_MODEL_ID,
  GEMINI_PRO_MODEL_ID,
  GROQ_MODEL_ID,
  GROQ_RESEARCH_MODEL_ID,
  getGeminiGenerationSettings,
  getGeminiProGenerationSettings,
  getGroqGenerationSettings,
  isComplexTaxQuestion,
  resolveProviderChain,
  selectGroqModel,
  shouldUseLiveResearch,
} from "@/lib/ai/generation-config";

describe("Gemini generation settings", () => {
  it("reserves the output budget for Flash and Pro models", () => {
    const flash = getGeminiGenerationSettings();
    const pro = getGeminiProGenerationSettings();

    expect(GEMINI_MODEL_ID).toBe("gemini-2.5-flash");
    expect(GEMINI_PRO_MODEL_ID).toBe("gemini-2.5-pro");
    expect(flash.maxOutputTokens).toBe(4_096);
    expect(flash.providerOptions.google.thinkingConfig).toEqual({
      thinkingBudget: 2_048,
      includeThoughts: false,
    });
    expect(pro.maxOutputTokens).toBe(8_192);
    expect(pro.providerOptions.google.thinkingConfig).toEqual({
      thinkingBudget: 4_096,
      includeThoughts: false,
    });
  });
});

describe("Groq model routing", () => {
  it.each([
    "Apa aturan pajak marketplace terbaru?",
    "Apakah PMK ini masih berlaku saat ini?",
    "Kapan batas pelaporan PPN sekarang?",
    "Ada pengumuman DJP tahun 2026?",
    "Bagaimana ketentuan PMK 111 tentang SP2DK?",
  ])("routes time-sensitive question to live research: %s", (query) => {
    expect(shouldUseLiveResearch(query)).toBe(true);
    expect(selectGroqModel(query)).toBe(GROQ_RESEARCH_MODEL_ID);
  });

  it.each([
    "Apa itu PPh Unifikasi?",
    "Hitung PPh Final konstruksi untuk kontrak 2,5 miliar",
    "Bagaimana cara daftar NPWP online?",
  ])("keeps stable or curated question on the high-capacity model: %s", (query) => {
    expect(shouldUseLiveResearch(query)).toBe(false);
    expect(selectGroqModel(query)).toBe(GROQ_MODEL_ID);
  });
});

describe("Complex tax detection and smart routing", () => {
  it("flags SP2DK and examination queries as complex", () => {
    expect(isComplexTaxQuestion("Saya dapat surat SP2DK dari KPP, harus bagaimana?")).toBe(true);
    expect(isComplexTaxQuestion("Cara hitung PPh 21 bulanan")).toBe(false);
  });

  it("routes complex or subscribed requests to gemini-2.5-pro first when Google key exists", () => {
    expect(
      resolveProviderChain({
        groqApiKey: "gsk_test",
        googleApiKey: "AIza_test",
        complex: true,
      })
    ).toEqual(["google-pro", "google", "groq"]);

    expect(
      resolveProviderChain({
        groqApiKey: "gsk_test",
        googleApiKey: "AIza_test",
        subscribed: true,
      })
    ).toEqual(["google-pro", "google", "groq"]);
  });

  it("keeps live research requests on Groq Compound first when wantLiveResearch is set", () => {
    expect(
      resolveProviderChain({
        groqApiKey: "gsk_test",
        googleApiKey: "AIza_test",
        complex: true,
        wantLiveResearch: true,
      })
    ).toEqual(["groq", "google"]);
  });
});

describe("Groq generation settings", () => {
  it("uses a capable free-tier model with bounded output", () => {
    const settings = getGroqGenerationSettings();

    expect(GROQ_MODEL_ID).toBe("openai/gpt-oss-120b");
    expect(settings).toEqual({ temperature: 0.2, maxOutputTokens: 4_096 });
  });
});

describe("Provider chain routing", () => {
  it("prefers Groq with Gemini fallback for text requests when both keys exist", () => {
    expect(resolveProviderChain({ groqApiKey: "gsk_test", googleApiKey: "AIza_test", hasImages: false })).toEqual([
      "groq",
      "google",
    ]);
  });

  it("routes image attachments directly to Gemini when available", () => {
    expect(resolveProviderChain({ groqApiKey: "gsk_test", googleApiKey: "AIza_test", hasImages: true })).toEqual([
      "google",
    ]);
  });

  it("returns an empty chain when images are sent without a Gemini key", () => {
    expect(resolveProviderChain({ groqApiKey: "gsk_test", googleApiKey: "", hasImages: true })).toEqual([]);
  });

  it("falls back to single configured provider for text requests", () => {
    expect(resolveProviderChain({ groqApiKey: "gsk_test", googleApiKey: "", hasImages: false })).toEqual(["groq"]);
    expect(resolveProviderChain({ groqApiKey: "", googleApiKey: "AIza_test", hasImages: false })).toEqual(["google"]);
    expect(resolveProviderChain({ groqApiKey: "", googleApiKey: "", hasImages: false })).toEqual([]);
  });
});
