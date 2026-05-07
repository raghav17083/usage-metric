import { aggregateUsage } from "../repositories/usageRepository";
import { HttpError } from "../types/http";

const INPUT_TOKEN_RATE = 0.001 / 1000;
const OUTPUT_TOKEN_RATE = 0.002 / 1000;

/** Validates query parameters and returns usage totals plus grouped billing data. */
export async function getUsageService(query: {
  api_key?: unknown;
  from?: unknown;
  to?: unknown;
  group_by?: unknown;
}) {
  if (typeof query.api_key !== "string" || !query.api_key) {
    throw new HttpError(400, "api_key is required");
  }
  if (query.group_by !== "day" && query.group_by !== "model") {
    throw new HttpError(400, "group_by must be day or model");
  }

  const from = parseIsoDate(query.from, "from");
  const to = parseIsoDate(query.to, "to");
  if (from >= to) {
    throw new HttpError(400, "from must be before to");
  }

  const usage = await aggregateUsage({
    apiKey: query.api_key,
    from,
    to,
    groupBy: query.group_by
  });

  return {
    api_key: query.api_key,
    from: from.toISOString(),
    to: to.toISOString(),
    group_by: query.group_by,
    total_input_tokens: usage.totals.inputTokens,
    total_output_tokens: usage.totals.outputTokens,
    total_tokens: usage.totals.inputTokens + usage.totals.outputTokens,
    total_cost: costFor(usage.totals.inputTokens, usage.totals.outputTokens),
    breakdown: usage.groups.map((group) => ({
      group: group.group,
      input_tokens: group.inputTokens,
      output_tokens: group.outputTokens,
      total_tokens: group.inputTokens + group.outputTokens,
      cost: costFor(group.inputTokens, group.outputTokens)
    }))
  };
}

function parseIsoDate(value: unknown, name: string): Date {
  if (typeof value !== "string") {
    throw new HttpError(400, `${name} is required`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, `${name} must be an ISO date`);
  }
  return date;
}

function costFor(inputTokens: number, outputTokens: number): number {
  return Number(
    (inputTokens * INPUT_TOKEN_RATE + outputTokens * OUTPUT_TOKEN_RATE).toFixed(
      6
    )
  );
}
