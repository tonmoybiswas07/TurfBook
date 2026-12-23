import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ZodType } from "zod";
import { AppError, type FieldError } from "../utils/AppError.js";

interface RequestValidationSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

/**
 * Validates the request with Zod before the controller runs.
 * On success, `req.body` / `req.params` are replaced with the parsed (and
 * sanitised) data. Parsed query parameters are stored on `res.locals.query`,
 * because Express 5 makes `req.query` read-only. On failure, a 400 response
 * lists every invalid field.
 *
 * Controllers can therefore trust the parsed body, params and query completely.
 */
export function validateRequest(schemas: RequestValidationSchemas): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    for (const key of ["body", "params", "query"] as const) {
      const schema = schemas[key];
      if (!schema) continue;

      const result = schema.safeParse(req[key]);

      if (!result.success) {
        const errors: FieldError[] = result.error.issues.map((issue) => ({
          field: issue.path.length > 0 ? issue.path.map(String).join(".") : key,
          message: issue.message,
        }));
        throw new AppError(400, "Validation failed", errors);
      }

      if (key === "body") {
        req.body = result.data;
      } else if (key === "params") {
        req.params = result.data as Request["params"];
      } else {
        res.locals.query = result.data;
      }
    }

    next();
  };
}
