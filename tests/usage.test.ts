import request from "supertest";
import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { pool } from "../src/db/pool";
import { runProvisioningTick } from "../src/services/provisioningService";
import { closeDatabase, makeDeploymentDue, prepareDatabase } from "./helpers";

const app = createApp();

beforeEach(async () => {
  await prepareDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

describe("usage aggregation", () => {
  it("returns totals, cost, and model breakdown", async () => {
    const created = await request(app)
      .post("/deployments")
      .send({ model: "model-a" })
      .expect(201);
    await makeDeploymentDue(created.body.deployment_id);
    await runProvisioningTick();
    const ready = await request(app)
      .get(`/deployments/${created.body.deployment_id}`)
      .expect(200);

    await pool.query(
      `
        INSERT INTO usage_events
          (id, api_key, deployment_id, model, input_tokens, output_tokens, created_at)
        VALUES
          ($1, $3, $4, 'model-a', 1000, 1000, '2026-01-01T00:00:00Z'),
          ($2, $3, $4, 'model-a', 500, 250, '2026-01-01T01:00:00Z')
      `,
      [
        randomUUID(),
        randomUUID(),
        ready.body.api_key,
        created.body.deployment_id
      ]
    );

    const usage = await request(app)
      .get("/usage")
      .query({
        api_key: ready.body.api_key,
        from: "2026-01-01T00:00:00.000Z",
        to: "2026-01-02T00:00:00.000Z",
        group_by: "model"
      })
      .expect(200);

    expect(usage.body.total_input_tokens).toBe(1500);
    expect(usage.body.total_output_tokens).toBe(1250);
    expect(usage.body.total_tokens).toBe(2750);
    expect(usage.body.total_cost).toBe(0.004);
    expect(usage.body.breakdown).toEqual([
      {
        group: "model-a",
        input_tokens: 1500,
        output_tokens: 1250,
        total_tokens: 2750,
        cost: 0.004
      }
    ]);
  });
});
