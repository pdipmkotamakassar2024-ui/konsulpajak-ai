import { describe, expect, it, vi } from "vitest";
import { PartialStreamError, streamWithProviderFallback } from "./provider-stream";

async function* chunksOf(items: string[], throwAtEnd?: Error): AsyncIterable<string> {
  for (const item of items) {
    yield item;
  }
  if (throwAtEnd) throw throwAtEnd;
}

describe("streamWithProviderFallback", () => {
  it("streams from Groq when primary succeeds without calling Gemini", async () => {
    const emitted: string[] = [];
    const runProvider = vi.fn((provider: "groq" | "google" | "google-pro") => ({
      stream: () => ({
        textStream: chunksOf([`Halo dari ${provider}`]),
        totalUsage: Promise.resolve({ inputTokens: 12, outputTokens: 8, totalTokens: 20 }),
      }),
      retryText: async () => ({ text: "" }),
    }));

    const result = await streamWithProviderFallback({
      providers: ["groq", "google"],
      runProvider,
      onChunk: (chunk) => emitted.push(chunk),
    });

    expect(result).toEqual({
      text: "Halo dari groq",
      provider: "groq",
      usage: { inputTokens: 12, outputTokens: 8, totalTokens: 20 },
    });
    expect(emitted).toEqual(["Halo dari groq"]);
    expect(runProvider).toHaveBeenCalledTimes(1);
    expect(runProvider).toHaveBeenCalledWith("groq");
  });

  it("falls back automatically to Gemini when Groq fails before output", async () => {
    const emitted: string[] = [];
    const onFallback = vi.fn();

    const result = await streamWithProviderFallback({
      providers: ["groq", "google"],
      runProvider: (provider) => {
        if (provider === "groq") {
          return {
            stream: () => ({ textStream: chunksOf(["   "], new Error("429 too many requests")) }),
            retryText: async () => ({ text: "" }),
          };
        }
        return {
          stream: () => ({ textStream: chunksOf(["Jawaban ", "Gemini"]) }),
          retryText: async () => ({ text: "" }),
        };
      },
      onChunk: (chunk) => emitted.push(chunk),
      onFallback,
    });

    expect(result).toEqual({ text: "Jawaban Gemini", provider: "google", usage: undefined });
    expect(emitted).toEqual(["Jawaban ", "Gemini"]);
    expect(onFallback).toHaveBeenCalledWith(expect.objectContaining({
      failedProvider: "groq",
      nextProvider: "google",
      errorCode: "AI_RATE_LIMIT",
    }));
  });

  it("falls back to Gemini when Groq produces an empty stream and empty retry", async () => {
    const emitted: string[] = [];

    const result = await streamWithProviderFallback({
      providers: ["groq", "google"],
      runProvider: (provider) => {
        if (provider === "groq") {
          return {
            stream: () => ({ textStream: chunksOf([]) }),
            retryText: async () => ({ text: "   ", finishReason: "stop" }),
          };
        }
        return {
          stream: () => ({ textStream: chunksOf(["Dari Gemini"]) }),
          retryText: async () => ({ text: "" }),
        };
      },
      onChunk: (chunk) => emitted.push(chunk),
    });

    expect(result).toEqual({ text: "Dari Gemini", provider: "google", usage: undefined });
    expect(emitted).toEqual(["Dari Gemini"]);
  });

  it("throws PartialStreamError when failure occurs mid-stream without switching providers", async () => {
    const emitted: string[] = [];
    const runProvider = vi.fn(() => ({
      stream: () => ({ textStream: chunksOf(["Sebagian ", "jawaban"], new Error("ETIMEDOUT")) }),
      retryText: async () => ({ text: "" }),
    }));

    await expect(
      streamWithProviderFallback({
        providers: ["groq", "google"],
        runProvider,
        onChunk: (chunk) => emitted.push(chunk),
      }),
    ).rejects.toBeInstanceOf(PartialStreamError);

    expect(emitted).toEqual(["Sebagian ", "jawaban"]);
    expect(runProvider).toHaveBeenCalledTimes(1);
  });

  it("rethrows when every configured provider fails", async () => {
    await expect(
      streamWithProviderFallback({
        providers: ["groq", "google"],
        runProvider: () => ({
          stream: () => {
            throw new Error("503 overloaded");
          },
          retryText: async () => ({ text: "" }),
        }),
        onChunk: () => {},
      }),
    ).rejects.toThrow("503 overloaded");
  });
});
