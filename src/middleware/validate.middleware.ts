import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { AppError, type FieldError } from "../utils/AppError";

interface ValidationSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

/**
 * Validates body, path params and query string with Zod.
 * On success the parsed (trimmed / stripped) body replaces req.body.
 */
export const validate =
  (schemas: ValidationSchemas): RequestHandler =>
  (req, _res, next) => {
    const errors: FieldError[] = [];

    const check = (schema: ZodType | undefined, input: unknown) => {
      if (!schema) return { ok: true as const, data: input };
      const result = schema.safeParse(input);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            field: issue.path.map(String).join(".") || "body",
            message: issue.message,
          });
        }
        return { ok: false as const };
      }
      return { ok: true as const, data: result.data };
    };

    const params = check(schemas.params, req.params);
    // An invalid :id is reported on its own, before body errors
    if (!params.ok) throw new AppError(400, "Validation Error", errors);

    check(schemas.query, req.query);
    const body = check(schemas.body, req.body ?? {});

    if (errors.length > 0) throw new AppError(400, "Validation Error", errors);
    if (schemas.body && body.ok) req.body = body.data;

    next();
  };
