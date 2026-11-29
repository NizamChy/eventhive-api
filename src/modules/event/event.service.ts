import { AppError } from "../../utils/AppError";
import { withTransaction } from "../../utils/transaction";
import { eventRepository } from "./event.repository";
import type { CreateEventInput, UpdateEventInput } from "./event.validation";

export const eventService = {
  async createEvent(organizerId: number, input: CreateEventInput) {
    return eventRepository.create({ ...input, organizer_id: organizerId });
  },

  async getAllEvents(search?: string) {
    return eventRepository.findAll(search || undefined);
  },

  async getEventById(id: number) {
    const event = await eventRepository.findById(id);
    if (!event) throw new AppError(404, "Event not found");

    const organizer = await eventRepository.findOrganizer(event.organizer_id);

    // Keep the documented key order: organizer sits right after organizer_id
    const { created_at, updated_at, ...rest } = event;
    return { ...rest, organizer, created_at, updated_at };
  },

  async updateEvent(id: number, userId: number, input: UpdateEventInput) {
    return withTransaction(async (client) => {
      // Lock the row so concurrent bookings can't change seats mid-update
      const event = await eventRepository.findByIdForUpdate(id, client);
      if (!event) throw new AppError(404, "Event not found");
      if (event.organizer_id !== userId) {
        throw new AppError(403, "Forbidden: you can only update your own events");
      }

      const fields: Record<string, unknown> = { ...input };

      if (input.total_seats !== undefined) {
        const sold = await eventRepository.countSoldTickets(id, client);
        const availableSeats = input.total_seats - sold;
        if (availableSeats < 0) {
          throw new AppError(
            400,
            `total_seats cannot be lower than the ${sold} tickets already sold for this event`,
          );
        }
        fields.available_seats = availableSeats;
      }

      return eventRepository.update(id, fields, client);
    });
  },

  async deleteEvent(id: number, userId: number) {
    await withTransaction(async (client) => {
      const event = await eventRepository.findByIdForUpdate(id, client);
      if (!event) throw new AppError(404, "Event not found");
      if (event.organizer_id !== userId) {
        throw new AppError(403, "Forbidden: you can only delete your own events");
      }

      if (await eventRepository.hasConfirmedBookings(id, client)) {
        throw new AppError(400, "Cannot delete an event that has confirmed bookings");
      }

      // Cancelled bookings are removed by ON DELETE CASCADE
      await eventRepository.delete(id, client);
    });
  },
};
