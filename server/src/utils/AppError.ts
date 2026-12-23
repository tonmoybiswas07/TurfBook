export interface FieldError {
  field: string;
  message: string;
}

/**
 * An error that is safe to show to the client, with an HTTP status code.
 * Throw it from controllers/services/middleware; the central error handler
 * turns it into a consistent JSON response.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly errors?: FieldError[];

  constructor(statusCode: number, message: string, errors?: FieldError[]) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.errors = errors;
  }
}
