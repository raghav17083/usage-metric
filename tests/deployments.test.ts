import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { runProvisioningTick } from "../src/services/provisioningService";
import { closeDatabase, makeDeploymentDue, prepareDatabase } from "./helpers";

const app = createApp();

beforeEach(async () => {
  await prepareDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

describe("deployment lifecycle", () => {
  it("creates, promotes, and terminates a deployment", async () => {
    const created = await request(app)
      .post("/deployments")
      .send({ model: "model-a" })
      .expect(201);

    expect(created.body.status).toBe("provisioning");

    const beforeReady = await request(app)
      .get(`/deployments/${created.body.deployment_id}`)
      .expect(200);
    expect(beforeReady.body.api_key).toBeUndefined();

    await makeDeploymentDue(created.body.deployment_id);
    await expect(runProvisioningTick()).resolves.toBe(1);

    const ready = await request(app)
      .get(`/deployments/${created.body.deployment_id}`)
      .expect(200);
    expect(ready.body.status).toBe("ready");
    expect(ready.body.api_key).toMatch(/^pk_/);
    expect(ready.body.endpoint_url).toContain(created.body.deployment_id);

    const terminated = await request(app)
      .delete(`/deployments/${created.body.deployment_id}`)
      .expect(200);
    expect(terminated.body.status).toBe("terminated");
  });

  it("promotes due deployments from database state, not setTimeout callbacks", async () => {
    const created = await request(app)
      .post("/deployments")
      .send({ model: "model-b" })
      .expect(201);

    await makeDeploymentDue(created.body.deployment_id);
    await expect(runProvisioningTick()).resolves.toBe(1);

    const ready = await request(app)
      .get(`/deployments/${created.body.deployment_id}`)
      .expect(200);
    expect(ready.body.status).toBe("ready");
  });
});
