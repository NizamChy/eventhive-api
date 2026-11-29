import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { AppError, type FieldError } from "../utils/AppError";

interface ErrorBody {
  success: false;
  message: string;
  errors?: FieldError[];
}

// PostgreSQL error codes we can map to client errors
const PG_UNIQUE_VIOLATION = "23505";
const PG_FOREIGN_KEY_VIOLATION = "23503";
const PG_CHECK_VIOLATION = "23514";
const PG_NOT_NULL_VIOLATION = "23502";
const PG_INVALID_INPUT = ["22P02", "22003", "22007", "22008"];

const hasCode = (err: unknown): err is { code: string } =>
  typeof err === "object" &&
  err !== null &&
  "code" in err &&
  typeof (err as { code: unknown }).code === "string";

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

/**
 * Centralized error handler (4 parameters). Express 5 forwards both
 * thrown errors and rejected promises from async handlers here.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let statusCode = 500;
  const body: ErrorBody = { success: false, message: "Internal Server Error" };

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    body.message = err.message;
    if (err.errors?.length) body.errors = err.errors;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    body.message = "Validation Error";
    body.errors = err.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      message: issue.message,
    }));
  } else if (
    typeof err === "object" &&
    err !== null &&
    (err as { type?: string }).type === "entity.parse.failed"
  ) {
    statusCode = 400;
    body.message = "Invalid JSON in request body";
  } else if (hasCode(err) && err.code === PG_UNIQUE_VIOLATION) {
    statusCode = 409;
    body.message = "A record with this value already exists";
  } else if (
    hasCode(err) &&
    [PG_CHECK_VIOLATION, PG_NOT_NULL_VIOLATION, PG_FOREIGN_KEY_VIOLATION].includes(err.code)
  ) {
    statusCode = 400;
    body.message = "Request violates a database constraint";
  } else if (hasCode(err) && PG_INVALID_INPUT.includes(err.code)) {
    statusCode = 400;
    body.message = "Invalid input value";
  }

  if (statusCode >= 500) {
    // Log the real error on the server, never send it to the client
    console.error(err);
  }

  res.status(statusCode).json(body);
};
