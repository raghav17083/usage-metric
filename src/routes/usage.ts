import { Router } from "express";
import { getUsageService } from "../services/usageService";
import { asyncHandler } from "./asyncHandler";

export const usageRouter = Router();

/** Handles billing-style usage aggregation queries. */
usageRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const response = await getUsageService(req.query);
    res.json(response);
  })
);
