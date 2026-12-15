import type { AIProvider } from "./generation-config";
import { classifyAIProviderError, type AIProviderErrorCode } from "./provider-fallback";

export interface ProviderStreamResult {
  textStream: AsyncIterable<string>;
  finishReason?: PromiseLike<unknown>;
  usage?: PromiseLike<unknown>;
  totalUsage?: PromiseLike<unknown>;
  warnings?: PromiseLike<unknown>;
}

export interface ProviderAttemptRunner {
  stream: () => ProviderStreamResult | Promise<ProviderStreamResult>;
  retryText: () => Promise<{ text: string; finishReason?: unknown; usage?: unknown; totalUsage?: unknown }>;
}

export class PartialStreamError extends Error {
  readonly partialText: string;
  readonly provider: AIProvider;
  readonly originalError: unknown;

  constructor(partialText: string, provider: AIProvider, originalError: unknown) {
    super(originalError instanceof Error ? originalError.message : "AI stream interrupted");
    this.name = "PartialStreamError";
    this.partialText = partialText;
    this.provider = provider;
    this.originalError = originalError;
  }
}

export interface StreamFallbackOptions {
  providers: AIProvider[];
  runProvider: (provider: AIProvider) => ProviderAttemptRunner;
  onChunk: (chunk: string) => void;
  onFallback?: (info: {
    failedProvider: AIProvider;
    nextProvider: AIProvider;
    errorCode: AIProviderErrorCode;
    error: unknown;
  }) => void;
  onEmptyStream?: (info: {
    provider: AIProvider;
    finishReason?: unknown;
    usage?: unknown;
    warnings?: unknown;
  }) => void;
}

/**
 * Streams text from the primary AI provider and transparently falls back to the
 * next provider in the chain when a failure happens before any non-whitespace
 * output has been emitted to the client. Returns token usage metadata when available.
 */
export async function streamWithProviderFallback({
  providers,
  runProvider,
  onChunk,
  onFallback,
  onEmptyStream,
}: StreamFallbackOptions): Promise<{ text: string; provider: AIProvider; usage?: unknown }> {
  if (providers.length === 0) {
    throw new Error("No AI providers configured.");
  }

  for (let index = 0; index < providers.length; index += 1) {
    const provider = providers[index];
    let fullText = "";
    let pendingWhitespace = "";
    let hasEmitted = false;

    try {
      const runner = runProvider(provider);
      const result = await runner.stream();

      for await (const chunk of result.textStream) {
        if (!chunk) continue;
        fullText += chunk;

        if (!hasEmitted) {
          pendingWhitespace += chunk;
          if (pendingWhitespace.trim().length > 0) {
            hasEmitted = true;
            onChunk(pendingWhitespace);
            pendingWhitespace = "";
          }
        } else {
          onChunk(chunk);
        }
      }

      if (!hasEmitted) {
        const [finishReasonRes, usageRes, warningsRes] = await Promise.allSettled([
          Promise.resolve(result.finishReason),
          Promise.resolve(result.totalUsage ?? result.usage),
          Promise.resolve(result.warnings),
        ]);
        onEmptyStream?.({
          provider,
          finishReason: finishReasonRes.status === "fulfilled" ? finishReasonRes.value : undefined,
          usage: usageRes.status === "fulfilled" ? usageRes.value : undefined,
          warnings: warningsRes.status === "fulfilled" ? warningsRes.value : undefined,
        });

        const retry = await runner.retryText();
        const retryText = (retry.text || "").trim();
        if (!retryText) {
          throw new Error(`Model returned an empty response after retry (${String(retry.finishReason ?? "unknown")}).`);
        }
        fullText = retryText;
        hasEmitted = true;
        onChunk(fullText);
        return { text: fullText.trim(), provider, usage: retry.totalUsage ?? retry.usage };
      }

      let usage: unknown;
      try {
        usage = await Promise.resolve(result.totalUsage ?? result.usage);
      } catch {
        usage = undefined;
      }

      return { text: fullText.trim(), provider, usage };
    } catch (error) {
      if (hasEmitted) {
        throw new PartialStreamError(fullText, provider, error);
      }

      if (index + 1 < providers.length) {
        const nextProvider = providers[index + 1];
        onFallback?.({
          failedProvider: provider,
          nextProvider,
          errorCode: classifyAIProviderError(error),
          error,
        });
        continue;
      }

      throw error;
    }
  }

  throw new Error("No AI providers succeeded.");
}
