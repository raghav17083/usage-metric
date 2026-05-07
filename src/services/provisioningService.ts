import { promoteDueDeployments } from "../repositories/deploymentRepository";

/** Runs one durable provisioning pass and returns the number of promoted rows. */
export async function runProvisioningTick(): Promise<number> {
  const promoted = await promoteDueDeployments();
  return promoted.length;
}
