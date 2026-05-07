import { Router } from "express";
import { createCompletionService } from "../services/completionService";
import { asyncHandler } from "./asyncHandler";

export const completionsRouter = Router();

/** Handles mocked completions, including auth, state checks, rate limit, and metering. */
completionsRouter.post(
  "/:deployment_id/completions",
  asyncHandler(async (req, res) => {
    const response = await createCompletionService({
      deploymentId: req.params.deployment_id as string,
      authorization: req.header("authorization"),
      prompt: req.body?.prompt
    });
    res.json(response);
  })
);
