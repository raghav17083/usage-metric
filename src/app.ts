import express, { NextFunction, Request, Response } from "express";
import { completionsRouter } from "./routes/completions";
import { deploymentsRouter } from "./routes/deployments";
import { usageRouter } from "./routes/usage";
import { HttpError } from "./types/http";

/** Builds the Express app without starting a network listener. */
export function createApp() {
  const app = express();

  app.use(express.json());
  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use("/deployments", deploymentsRouter);
  app.use("/v1", completionsRouter);
  app.use("/usage", usageRouter);

  app.use(
    (error: Error, _req: Request, res: Response, _next: NextFunction) => {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }

      console.error(error);
      res.status(500).json({ error: "internal server error" });
    }
  );

  return app;
}
