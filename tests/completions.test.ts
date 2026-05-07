import request from "supertest";
import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { pool } from "../src/db/pool";
import { runProvisioningTick } from "../src/services/provisioningService";
import { closeDatabase, makeDeploymentDue, prepareDatabase } from "./helpers";

const app = createApp();

async function createReadyDeployment() {
  const created = await request(app)
    .post("/deployments")
    .send({ model: "model-a" })
    .expect(201);
  await makeDeploymentDue(created.body.deployment_id);
  await runProvisioningTick();
  const ready = await request(app)
    .get(`/deployments/${created.body.deployment_id}`)
    .expect(200);
  return ready.body as { deployment_id: string; api_key: string };
}

beforeEach(async () => {
  await prepareDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

describe("completions and metering", () => {
  it("rejects invalid auth and records successful usage", async () => {
    const deployment = await createReadyDeployment();

    await request(app)
      .post(`/v1/${deployment.deployment_id}/completions`)
      .send({ prompt: "hello" })
      .expect(401);

    const completion = await request(app)
      .post(`/v1/${deployment.deployment_id}/completions`)
      .set("Authorization", `Bearer ${deployment.api_key}`)
      .send({ prompt: "hello world" })
      .expect(200);

    expect(completion.body.output).toBe("mocked response");
    expect(completion.body.input_tokens).toBe(3);
    expect(completion.body.output_tokens).toBeGreaterThanOrEqual(50);
    expect(completion.body.output_tokens).toBeLessThanOrEqual(200);

    const usage = await pool.query("SELECT * FROM usage_events");
    expect(usage.rowCount).toBe(1);
    expect(usage.rows[0].deployment_id).toBe(deployment.deployment_id);
    expect(usage.rows[0].api_key).toBe(deployment.api_key);
  });

  it("returns 429 after 100 successful requests in the last minute", async () => {
    const deployment = await createReadyDeployment();

    for (let i = 0; i < 100; i += 1) {
      await pool.query(
        `
          INSERT INTO usage_events
            (id, api_key, deployment_id, model, input_tokens, output_tokens)
          VALUES ($1, $2, $3, 'model-a', 1, 1)
        `,
        [randomUUID(), deployment.api_key, deployment.deployment_id]
      );
    }

    await request(app)
      .post(`/v1/${deployment.deployment_id}/completions`)
      .set("Authorization", `Bearer ${deployment.api_key}`)
      .send({ prompt: "rate limited" })
      .expect(429);
  });
});
