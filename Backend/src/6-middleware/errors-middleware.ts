import { NextFunction, Request, Response } from "express";

class ErrorsMiddleware {
  public routeNotFound(request: Request, response: Response): void {
    response.status(404).json({
      error: `Route not found: ${request.originalUrl}`
    });
  }

  public catchAll(err: Error & { statusCode?: number }, _req: Request, res: Response, _next: NextFunction): void {
    const status = err.statusCode || 500;

    res.status(status).json({
      error: err.message || "Internal server error"
    });
  }
}

export const errorsMiddleware = new ErrorsMiddleware();
