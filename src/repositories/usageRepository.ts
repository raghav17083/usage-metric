import { randomUUID } from "node:crypto";
import { pool } from "../db/pool";
import { ModelName, UsageEvent } from "../types/domain";

function toUsageEvent(row: any): UsageEvent {
  return {
    id: row.id,
    apiKey: row.api_key,
    deploymentId: row.deployment_id,
    model: row.model,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    createdAt: row.created_at
  };
}

/** Records one billable usage event after a successful completion request. */
export async function createUsageEvent(input: {
  apiKey: string;
  deploymentId: string;
  model: ModelName;
  inputTokens: number;
  outputTokens: number;
}): Promise<UsageEvent> {
  const result = await pool.query(
    `
      INSERT INTO usage_events
        (id, api_key, deployment_id, model, input_tokens, output_tokens)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `,
    [
      randomUUID(),
      input.apiKey,
      input.deploymentId,
      input.model,
      input.inputTokens,
      input.outputTokens
    ]
  );
  return toUsageEvent(result.rows[0]);
}

/** Counts recent successful usage events for a persisted rate limit. */
export async function countRecentUsageEvents(apiKey: string): Promise<number> {
  const result = await pool.query(
    `
      SELECT count(*)::int AS count
      FROM usage_events
      WHERE api_key = $1
        AND created_at >= now() - interval '1 minute'
    `,
    [apiKey]
  );
  return result.rows[0].count;
}

/** Aggregates usage by either day or model for billing-style queries. */
export async function aggregateUsage(input: {
  apiKey: string;
  from: Date;
  to: Date;
  groupBy: "day" | "model";
}): Promise<{
  totals: { inputTokens: number; outputTokens: number };
  groups: Array<{ group: string; inputTokens: number; outputTokens: number }>;
}> {
  const groupExpression =
    input.groupBy === "day"
      ? "to_char(date_trunc('day', created_at), 'YYYY-MM-DD')"
      : "model";

  const [totalsResult, groupsResult] = await Promise.all([
    pool.query(
      `
        SELECT
          coalesce(sum(input_tokens), 0)::int AS input_tokens,
          coalesce(sum(output_tokens), 0)::int AS output_tokens
        FROM usage_events
        WHERE api_key = $1
          AND created_at >= $2
          AND created_at < $3
      `,
      [input.apiKey, input.from, input.to]
    ),
    pool.query(
      `
        SELECT
          ${groupExpression} AS group_key,
          coalesce(sum(input_tokens), 0)::int AS input_tokens,
          coalesce(sum(output_tokens), 0)::int AS output_tokens
        FROM usage_events
        WHERE api_key = $1
          AND created_at >= $2
          AND created_at < $3
        GROUP BY group_key
        ORDER BY group_key ASC
      `,
      [input.apiKey, input.from, input.to]
    )
  ]);

  return {
    totals: {
      inputTokens: totalsResult.rows[0].input_tokens,
      outputTokens: totalsResult.rows[0].output_tokens
    },
    groups: groupsResult.rows.map((row) => ({
      group: row.group_key,
      inputTokens: row.input_tokens,
      outputTokens: row.output_tokens
    }))
  };
}
