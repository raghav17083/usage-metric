import { runProvisioningTick } from "../services/provisioningService";

export interface SchedulerHandle {
  stop: () => void;
}

/**
 * Starts the lightweight provisioning scheduler.
 *
 * The timer only decides when to poll; the actual schedule is stored in
 * Postgres, which is what makes provisioning durable across app restarts.
 */
export function startProvisioningScheduler(
  intervalMs = 1000
): SchedulerHandle {
  const timer = setInterval(() => {
    runProvisioningTick().catch((error) => {
      console.error("provisioning scheduler failed", error);
    });
  }, intervalMs);

  return {
    stop: () => clearInterval(timer)
  };
}
