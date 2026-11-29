import { z } from "zod";

const MAX_INT = 2147483647; // PostgreSQL INTEGER upper bound

/** Path parameter ":id" must be a positive integer. */
export const idParamSchema = z.object({
  id: z
    .string()
    .refine(
      (value) => /^\d+$/.test(value) && Number(value) > 0 && Number(value) <= MAX_INT,
      "id must be a positive integer",
    ),
});
