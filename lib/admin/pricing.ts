export const USD_TO_IDR_RATE = 16_000;

interface ModelRateUsdPerMillion {
  input: number;
  output: number;
}

const MODEL_PRICING_USD_PER_1M: Record<string, ModelRateUsdPerMillion> = {
  "gemini-2.5-pro": { input: 1.25, output: 10.0 },
  "gemini-2.5-flash": { input: 0.3, output: 2.5 },
  "openai/gpt-oss-120b": { input: 0.15, output: 0.75 },
  "groq/compound": { input: 0.15, output: 0.75 },
};

export interface TokenBreakdownRow {
  provider: string | null;
  model: string | null;
  requests: number;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  reasoning_tokens: number;
}

export interface TokenBreakdownWithCost extends TokenBreakdownRow {
  estimated_cost_usd: number;
  estimated_cost_idr: number;
}

export interface TokenPeriodSummary {
  rows: TokenBreakdownWithCost[];
  totals: {
    requests: number;
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
    reasoning_tokens: number;
    estimated_cost_usd: number;
    estimated_cost_idr: number;
  };
}

export function estimateModelCostUsd(
  model: string | null | undefined,
  inputTokens: number,
  outputTokens: number
): number {
  const rate = model ? MODEL_PRICING_USD_PER_1M[model] : undefined;
  if (!rate) return 0;
  const inputCost = (Math.max(0, inputTokens) / 1_000_000) * rate.input;
  const outputCost = (Math.max(0, outputTokens) / 1_000_000) * rate.output;
  return inputCost + outputCost;
}

export function summarizePeriodTokens(rows: TokenBreakdownRow[] | null | undefined): TokenPeriodSummary {
  const safeRows = Array.isArray(rows) ? rows : [];
  const rowsWithCost: TokenBreakdownWithCost[] = safeRows.map((row) => {
    const requests = Number(row.requests || 0);
    const input_tokens = Number(row.input_tokens || 0);
    const output_tokens = Number(row.output_tokens || 0);
    const total_tokens = Number(row.total_tokens || 0);
    const reasoning_tokens = Number(row.reasoning_tokens || 0);
    const estimated_cost_usd = estimateModelCostUsd(row.model, input_tokens, output_tokens);
    return {
      provider: row.provider ?? null,
      model: row.model ?? null,
      requests,
      input_tokens,
      output_tokens,
      total_tokens,
      reasoning_tokens,
      estimated_cost_usd,
      estimated_cost_idr: Math.round(estimated_cost_usd * USD_TO_IDR_RATE),
    };
  });

  const totals = rowsWithCost.reduce(
    (acc, row) => ({
      requests: acc.requests + row.requests,
      input_tokens: acc.input_tokens + row.input_tokens,
      output_tokens: acc.output_tokens + row.output_tokens,
      total_tokens: acc.total_tokens + row.total_tokens,
      reasoning_tokens: acc.reasoning_tokens + row.reasoning_tokens,
      estimated_cost_usd: acc.estimated_cost_usd + row.estimated_cost_usd,
      estimated_cost_idr: acc.estimated_cost_idr + row.estimated_cost_idr,
    }),
    {
      requests: 0,
      input_tokens: 0,
      output_tokens: 0,
      total_tokens: 0,
      reasoning_tokens: 0,
      estimated_cost_usd: 0,
      estimated_cost_idr: 0,
    }
  );

  return { rows: rowsWithCost, totals };
}
