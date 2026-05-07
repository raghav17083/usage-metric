import { randomBytes, randomUUID } from "node:crypto";
import { PoolClient } from "pg";
import { config } from "../config";
import { pool } from "../db/pool";
import { Deployment, ModelName } from "../types/domain";

function toDeployment(row: any): Deployment {
  return {
    id: row.id,
    model: row.model,
    status: row.status,
    apiKey: row.api_key,
    endpointUrl: row.endpoint_url,
    provisioningDueAt: row.provisioning_due_at,
    createdAt: row.created_at,
    readyAt: row.ready_at,
    terminatedAt: row.terminated_at
  };
}

function generateApiKey(): string {
  return `pk_${randomBytes(24).toString("hex")}`;
}

function endpointFor(deploymentId: string): string {
  return `${config.baseUrl}/v1/${deploymentId}/completions`;
}

/** Persists a new deployment in provisioning state. */
export async function createDeployment(model: ModelName): Promise<Deployment> {
  const id = randomUUID();
  const result = await pool.query(
    `
      INSERT INTO deployments (id, model, status, provisioning_due_at)
      VALUES ($1, $2, 'provisioning', now() + interval '10 seconds')
      RETURNING *
    `,
    [id, model]
  );

  return toDeployment(result.rows[0]);
}

/** Fetches a deployment by id, returning null when it does not exist. */
export async function findDeploymentById(
  id: string
): Promise<Deployment | null> {
  const result = await pool.query("SELECT * FROM deployments WHERE id = $1", [
    id
  ]);
  return result.rows[0] ? toDeployment(result.rows[0]) : null;
}

/** Fetches a deployment by API key for authentication checks. */
export async function findDeploymentByApiKey(
  apiKey: string
): Promise<Deployment | null> {
  const result = await pool.query(
    "SELECT * FROM deployments WHERE api_key = $1",
    [apiKey]
  );
  return result.rows[0] ? toDeployment(result.rows[0]) : null;
}

/** Marks a deployment as terminated; ready/provisioning rows both terminate cleanly. */
export async function terminateDeployment(
  id: string
): Promise<Deployment | null> {
  const result = await pool.query(
    `
      UPDATE deployments
      SET status = 'terminated', terminated_at = now()
      WHERE id = $1
      RETURNING *
    `,
    [id]
  );
  return result.rows[0] ? toDeployment(result.rows[0]) : null;
}

/**
 * Promotes due provisioning rows inside one transaction.
 *
 * The due timestamp lives in Postgres, so this works after process restarts and
 * does not depend on volatile timer callbacks.
 */
export async function promoteDueDeployments(limit = 50): Promise<Deployment[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const due = await client.query(
      `
        SELECT *
        FROM deployments
        WHERE status = 'provisioning'
          AND provisioning_due_at <= now()
        ORDER BY provisioning_due_at ASC
        LIMIT $1
        FOR UPDATE SKIP LOCKED
      `,
      [limit]
    );

    const promoted: Deployment[] = [];
    for (const row of due.rows) {
      promoted.push(await markReady(client, row.id));
    }

    await client.query("COMMIT");
    return promoted;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function markReady(client: PoolClient, id: string): Promise<Deployment> {
  const result = await client.query(
    `
      UPDATE deployments
      SET status = 'ready',
          api_key = $2,
          endpoint_url = $3,
          ready_at = now()
      WHERE id = $1
        AND status = 'provisioning'
      RETURNING *
    `,
    [id, generateApiKey(), endpointFor(id)]
  );
  return toDeployment(result.rows[0]);
}
