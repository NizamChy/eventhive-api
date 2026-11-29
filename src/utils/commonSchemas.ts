import { z } from "zod";

/** Path parameter ":id" must be a positive integer. */
export const idParamSchema = z.object({
  id: z
    .string()
    .regex(/^\d+$/, "id must be a positive integer")
    .refine((v) => Number(v) > 0 && Number(v) <= 2147483647, "id must be a positive integer"),
});
