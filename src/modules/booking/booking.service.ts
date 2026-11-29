import { AppError } from "../../utils/AppError";
import { withTransaction } from "../../utils/transaction";
import { eventRepository } from "../event/event.repository";
import { bookingRepository } from "./booking.repository";
import type { CreateBookingInput } from "./booking.validation";

export const bookingService = {
  async bookTickets(userId: number, input: CreateBookingInput) {
    return withTransaction(async (client) => {
      // FOR UPDATE lock: two people can't grab the last seats at the same time
      const event = await eventRepository.findByIdForUpdate(input.event_id, client);
      if (!event) throw new AppError(404, "Event not found");

      if (event.organizer_id === userId) {
        throw new AppError(403, "Forbidden: organizers cannot book tickets for their own events");
      }

      if (new Date(event.date).getTime() <= Date.now()) {
        throw new AppError(400, "Cannot book tickets for an event that has already taken place");
      }

      if (event.available_seats < input.tickets_booked) {
        throw new AppError(400, "Insufficient available seats for this event");
      }

      await bookingRepository.adjustAvailableSeats(event.id, -input.tickets_booked, client);

      return bookingRepository.create(
        {
          event_id: event.id,
          attendee_id: userId,
          tickets_booked: input.tickets_booked,
          unit_price: event.price,
        },
        client,
      );
    });
  },

  async getMyBookings(userId: number) {
    return bookingRepository.findByAttendee(userId);
  },

  async cancelBooking(bookingId: number, userId: number) {
    // 1. Existence (404) and ownership (403) checks
    const found = await bookingRepository.findById(bookingId);
    if (!found) throw new AppError(404, "Booking not found");
    if (found.attendee_id !== userId) {
      throw new AppError(403, "Forbidden: you can only cancel your own bookings");
    }

    return withTransaction(async (client) => {
      // Lock event first, then booking (same order as booking/delete flows)
      const event = await eventRepository.findByIdForUpdate(found.event_id, client);
      const booking = await bookingRepository.findByIdForUpdate(bookingId, client);
      if (!event || !booking) throw new AppError(404, "Booking not found");

      // 2. Already cancelled
      if (booking.status === "cancelled") {
        throw new AppError(409, "Booking is already cancelled");
      }

      // 3. Event already started
      if (new Date(event.date).getTime() <= Date.now()) {
        throw new AppError(400, "Cannot cancel a booking after the event has started");
      }

      // 4. Cancel and give the seats back
      const cancelled = await bookingRepository.markCancelled(booking.id, client);
      await bookingRepository.adjustAvailableSeats(event.id, booking.tickets_booked, client);
      return cancelled;
    });
  },
};
