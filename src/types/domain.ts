export type ModelName = "model-a" | "model-b";
export type DeploymentStatus = "provisioning" | "ready" | "terminated";

export interface Deployment {
  id: string;
  model: ModelName;
  status: DeploymentStatus;
  apiKey: string | null;
  endpointUrl: string | null;
  provisioningDueAt: Date;
  createdAt: Date;
  readyAt: Date | null;
  terminatedAt: Date | null;
}

export interface UsageEvent {
  id: string;
  apiKey: string;
  deploymentId: string;
  model: ModelName;
  inputTokens: number;
  outputTokens: number;
  createdAt: Date;
}
