import {
  createDeployment,
  findDeploymentById,
  terminateDeployment
} from "../repositories/deploymentRepository";
import { Deployment, ModelName } from "../types/domain";
import { HttpError } from "../types/http";

const allowedModels = new Set<ModelName>(["model-a", "model-b"]);

/** Validates and creates a provisioning deployment. */
export async function createDeploymentService(model: unknown) {
  if (typeof model !== "string" || !allowedModels.has(model as ModelName)) {
    throw new HttpError(400, "model must be one of: model-a, model-b");
  }

  const deployment = await createDeployment(model as ModelName);
  return {
    deployment_id: deployment.id,
    status: deployment.status
  };
}

/** Returns the public deployment representation for a GET request. */
export async function getDeploymentService(id: string) {
  const deployment = await requireDeployment(id);
  const response: Record<string, string> = {
    deployment_id: deployment.id,
    model: deployment.model,
    status: deployment.status
  };

  if (deployment.status === "ready") {
    response.endpoint_url = deployment.endpointUrl!;
    response.api_key = deployment.apiKey!;
  }

  return response;
}

/** Terminates a deployment and returns the updated public representation. */
export async function terminateDeploymentService(id: string) {
  const deployment = await terminateDeployment(id);
  if (!deployment) {
    throw new HttpError(404, "deployment not found");
  }

  return {
    deployment_id: deployment.id,
    status: deployment.status
  };
}

async function requireDeployment(id: string): Promise<Deployment> {
  const deployment = await findDeploymentById(id);
  if (!deployment) {
    throw new HttpError(404, "deployment not found");
  }
  return deployment;
}
