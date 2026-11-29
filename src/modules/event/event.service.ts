import { AppError } from "../../utils/AppError";
import { eventRepository } from "./event.repository";
import type { CreateEventInput } from "./event.validation";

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
};
