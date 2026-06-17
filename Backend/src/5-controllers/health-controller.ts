import express, { NextFunction, Request, Response } from "express";
import { ragService } from "../4-services/rag-service.js";

class HealthController {
  public readonly router = express.Router();

  public constructor() {
    this.router.get("/health", this.getHealth);
  }

  private getHealth = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const stats = await ragService.getStats();

      return res.json({
        ok: true,
        stats
      });
    } catch (error) {
      return next(error);
    }
  };
}

export const healthController = new HealthController();
