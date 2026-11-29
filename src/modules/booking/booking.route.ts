import { Router } from "express";
import { auth } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate.middleware";
import { bookingController } from "./booking.controller";
import { createBookingSchema } from "./booking.validation";

const router = Router();

router.post(
  "/",
  auth("attendee", "organizer"),
  validate({ body: createBookingSchema }),
  bookingController.create,
);
router.get("/", auth(), bookingController.getMine);

export const bookingRoutes = router;
