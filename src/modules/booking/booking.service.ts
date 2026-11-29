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
};
