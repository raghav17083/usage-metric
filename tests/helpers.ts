import { pool } from "../src/db/pool";
import { runMigrations } from "../src/db/migrate";

export async function prepareDatabase() {
  await runMigrations();
  await pool.query("TRUNCATE usage_events, deployments RESTART IDENTITY CASCADE");
}

export async function makeDeploymentDue(id: string) {
  await pool.query(
    "UPDATE deployments SET provisioning_due_at = now() - interval '1 second' WHERE id = $1",
    [id]
  );
}

export async function closeDatabase() {
  await pool.end();
}
