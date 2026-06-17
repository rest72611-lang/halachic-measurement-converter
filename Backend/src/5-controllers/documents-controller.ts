import express, { NextFunction, Request, Response } from "express";
import { DocumentInput } from "../3-models/rag-model.js";
import { ragService } from "../4-services/rag-service.js";

interface DocumentsRequestBody {
  documents?: DocumentInput[];
}

interface DirectoryRequestBody {
  directoryPath?: string;
}

class DocumentsController {
  public readonly router = express.Router();

  public constructor() {
    this.router.post("/documents", this.ingestDocuments);
    this.router.post("/documents/directory", this.ingestDirectory);
  }

  private ingestDocuments = async (
    req: Request<{}, {}, DocumentsRequestBody>,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const { documents } = req.body || {};

      if (!Array.isArray(documents) || documents.length === 0) {
        return res.status(400).json({
          error: "`documents` must be a non-empty array"
        });
      }

      const result = await ragService.ingestDocuments(documents);
      return res.status(201).json(result);
    } catch (error) {
      return next(error);
    }
  };

  private ingestDirectory = async (
    req: Request<{}, {}, DirectoryRequestBody>,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const { directoryPath } = req.body || {};

      if (directoryPath !== undefined && (typeof directoryPath !== "string" || !directoryPath.trim())) {
        return res.status(400).json({
          error: "`directoryPath` must be a non-empty string"
        });
      }

      const result = await ragService.ingestDirectory(directoryPath);
      return res.status(201).json(result);
    } catch (error) {
      return next(error);
    }
  };
}

export const documentsController = new DocumentsController();
