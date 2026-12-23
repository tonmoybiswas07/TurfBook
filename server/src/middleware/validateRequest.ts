import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ZodType } from "zod";
import { AppError, type FieldError } from "../utils/AppError.js";

interface RequestValidationSchemas {
  body?: ZodType;
  params?: ZodType;
}

/**
 * Validates the request with Zod before the controller runs.
 * On success, `req.body` / `req.params` are replaced with the parsed (and
 * sanitised) data. On failure, a 400 response lists every invalid field.
 *
 * Controllers can therefore trust `req.body` completely.
 */
export function validateRequest(schemas: RequestValidationSchemas): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    for (const key of ["body", "params"] as const) {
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

      // Express 5 makes req.query read-only, but body and params are writable.
      if (key === "body") {
        req.body = result.data;
      } else {
        req.params = result.data as Request["params"];
      }
    }

    next();
  };
}
