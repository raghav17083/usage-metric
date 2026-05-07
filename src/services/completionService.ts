import {
  findDeploymentByApiKey,
  findDeploymentById
} from "../repositories/deploymentRepository";
import {
  countRecentUsageEvents,
  createUsageEvent
} from "../repositories/usageRepository";
import { HttpError } from "../types/http";

const REQUESTS_PER_MINUTE = 5; //for testing purposes, keep this low to trigger rate limits

/** Authenticates, meters, and returns a mocked completion response. */
export async function createCompletionService(input: {
  deploymentId: string;
  authorization: string | undefined;
  prompt: unknown;
}) {
  const apiKey = parseBearerToken(input.authorization);
  const authDeployment = await findDeploymentByApiKey(apiKey);
  if (!authDeployment) {
    throw new HttpError(401, "invalid api key");
  }

  const requestedDeployment = await findDeploymentById(input.deploymentId);
  if (!requestedDeployment) {
    throw new HttpError(404, "deployment not found");
  }
  if (requestedDeployment.id !== authDeployment.id) {
    throw new HttpError(403, "api key does not match deployment");
  }
  if (requestedDeployment.status !== "ready") {
    throw new HttpError(409, "deployment is not ready");
  }
  if (typeof input.prompt !== "string") {
    throw new HttpError(400, "prompt must be a string");
  }

  const recentCount = await countRecentUsageEvents(apiKey);
  if (recentCount >= REQUESTS_PER_MINUTE) {
    throw new HttpError(429, "rate limit exceeded");
  }

  const inputTokens = Math.round(input.prompt.length / 4);
  const outputTokens = randomIntInclusive(50, 200);
  await createUsageEvent({
    apiKey,
    deploymentId: requestedDeployment.id,
    model: requestedDeployment.model,
    inputTokens,
    outputTokens
  });

  return {
    output: "mocked response",
    input_tokens: inputTokens,
    output_tokens: outputTokens
  };
}

function parseBearerToken(authorization: string | undefined): string {
  if (!authorization?.startsWith("Bearer ")) {
    throw new HttpError(401, "missing bearer token");
  }
  return authorization.slice("Bearer ".length).trim();
}

function randomIntInclusive(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
