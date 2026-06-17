import express, { NextFunction, Request, Response } from "express";
import path from "node:path";
import { appConfig } from "./2-utils/app-config.js";
import { ragService } from "./4-services/rag-service.js";
import { healthController } from "./5-controllers/health-controller.js";
import { documentsController } from "./5-controllers/documents-controller.js";
import { queryController } from "./5-controllers/query-controller.js";
import { errorsMiddleware } from "./6-middleware/errors-middleware.js";

const server = express();

server.use(express.json({ limit: "2mb" }));

server.use(healthController.router);
server.use(documentsController.router);
server.use(queryController.router);

server.use(express.static(appConfig.frontendDistPath));

server.get("*", (request: Request, response: Response, next: NextFunction) => {
  if (
    request.path.startsWith("/documents") ||
    request.path.startsWith("/query") ||
    request.path.startsWith("/health")
  ) {
    return next();
  }

  return response.sendFile(path.join(appConfig.frontendDistPath, "index.html"), (error) => {
    if (error) {
      next(error);
    }
  });
});

server.use(errorsMiddleware.routeNotFound);
server.use(errorsMiddleware.catchAll);

server.listen(appConfig.port, () => {
  console.log(`Listening on http://localhost:${appConfig.port}`);

  if (!appConfig.hasOpenAIKey) {
    console.log("OpenAI key not configured. Direct converter mode is available; RAG index will be built when a real key is provided.");
    return;
  }

  void ragService
    .ensureIndexReady()
    .then(() => console.log("RAG index is ready"))
    .catch((error) => console.error("Failed to prepare RAG index:", error));
});
