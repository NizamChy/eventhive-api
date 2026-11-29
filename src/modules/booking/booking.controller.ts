import type { Request, Response } from "express";
import { getAuthUser } from "../../middleware/auth.middleware";
import { sendResponse } from "../../utils/sendResponse";
import { bookingService } from "./booking.service";

export const bookingController = {
  async create(req: Request, res: Response) {
    const user = getAuthUser(req);
    const booking = await bookingService.bookTickets(user.id, req.body);
    sendResponse(res, 201, "Tickets booked successfully", booking);
  },

  async getMine(req: Request, res: Response) {
    const user = getAuthUser(req);
    const bookings = await bookingService.getMyBookings(user.id);
    sendResponse(res, 200, "Bookings retrieved successfully", bookings);
  },

  async cancel(req: Request, res: Response) {
    const user = getAuthUser(req);
    const booking = await bookingService.cancelBooking(Number(req.params.id), user.id);
    sendResponse(res, 200, "Booking cancelled successfully", booking);
  },
};
