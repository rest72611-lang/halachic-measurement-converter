import express, { NextFunction, Request, Response } from "express";
import { ragService } from "../4-services/rag-service.js";

interface QueryRequestBody {
  query?: string;
  topK?: number;
}

class QueryController {
  public readonly router = express.Router();

  public constructor() {
    this.router.post("/query", this.askQuestion);
  }

  private askQuestion = async (
    req: Request<{}, {}, QueryRequestBody>,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const { query, topK } = req.body || {};

      if (typeof query !== "string" || query.trim().length === 0) {
        return res.status(400).json({
          error: "`query` must be a non-empty string"
        });
      }

      const parsedTopK = topK === undefined ? 5 : Number(topK);

      if (!Number.isInteger(parsedTopK) || parsedTopK <= 0) {
        return res.status(400).json({
          error: "`topK` must be a positive integer"
        });
      }

      const result = await ragService.query(query, parsedTopK);
      return res.json(result);
    } catch (error) {
      return next(error);
    }
  };
}

export const queryController = new QueryController();
