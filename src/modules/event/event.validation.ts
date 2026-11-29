import { z } from "zod";

const MAX_PRICE = 99_999_999.99;

const dateField = z
  .string({ error: "date is required and must be a valid date string" })
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), "date must be a valid ISO date string")
  .transform((value) => new Date(value));

const priceField = z
  .number({ error: "price is required and must be a number" })
  .min(0, "price must be 0 or greater")
  .max(MAX_PRICE, `price must be at most ${MAX_PRICE}`)
  .refine(
    (value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6,
    "price can have at most 2 decimal places",
  );

const totalSeatsField = z
  .number({ error: "total_seats is required and must be a number" })
  .int("total_seats must be an integer")
  .min(1, "total_seats must be greater than 0")
  .max(1_000_000, "total_seats must be at most 1000000");

const textField = (name: string, max: number) =>
  z
    .string({ error: `${name} is required` })
    .trim()
    .min(1, `${name} is required`)
    .max(max, `${name} must be at most ${max} characters`);

export const createEventSchema = z.object({
  title: textField("title", 200),
  description: textField("description", 5000),
  category: textField("category", 50),
  date: dateField,
  location: textField("location", 255),
  total_seats: totalSeatsField,
  price: priceField,
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message:
      "At least one field is required: title, description, category, date, location, total_seats, price",
  });

export const listEventsQuerySchema = z.object({
  search: z.string({ error: "search must be a single string" }).trim().max(200).optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
