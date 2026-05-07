import { Router } from "express";
import {
  createDeploymentService,
  getDeploymentService,
  terminateDeploymentService
} from "../services/deploymentService";
import { asyncHandler } from "./asyncHandler";

export const deploymentsRouter = Router();

/** Handles deployment creation and returns the provisioning state. */
deploymentsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const response = await createDeploymentService(req.body?.model);
    res.status(201).json(response);
  })
);

/** Handles deployment lookup and reveals credentials only once ready. */
deploymentsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const response = await getDeploymentService(req.params.id);
    res.json(response);
  })
);

/** Handles deployment termination. */
deploymentsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const response = await terminateDeploymentService(req.params.id);
    res.json(response);
  })
);
