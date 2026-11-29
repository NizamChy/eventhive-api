import type { Request, Response } from "express";
import { getAuthUser } from "../../middleware/auth.middleware";
import { sendResponse } from "../../utils/sendResponse";
import { eventService } from "./event.service";

export const eventController = {
  async create(req: Request, res: Response) {
    const user = getAuthUser(req);
    const event = await eventService.createEvent(user.id, req.body);
    sendResponse(res, 201, "Event created successfully", event);
  },

  async getAll(req: Request, res: Response) {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;
    const events = await eventService.getAllEvents(search);
    sendResponse(res, 200, "Events retrieved successfully", events);
  },

  async getById(req: Request, res: Response) {
    const event = await eventService.getEventById(Number(req.params.id));
    sendResponse(res, 200, "Event retrieved successfully", event);
  },

  async update(req: Request, res: Response) {
    const user = getAuthUser(req);
    const event = await eventService.updateEvent(Number(req.params.id), user.id, req.body);
    sendResponse(res, 200, "Event updated successfully", event);
  },

  async remove(req: Request, res: Response) {
    const user = getAuthUser(req);
    await eventService.deleteEvent(Number(req.params.id), user.id);
    sendResponse(res, 200, "Event deleted successfully", null);
  },
};
