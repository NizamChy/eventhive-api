import { Router } from "express";
import { auth } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate.middleware";
import { idParamSchema } from "../../utils/commonSchemas";
import { eventController } from "./event.controller";
import { createEventSchema, listEventsQuerySchema } from "./event.validation";

const router = Router();

router.post("/", auth("organizer"), validate({ body: createEventSchema }), eventController.create);
router.get("/", validate({ query: listEventsQuerySchema }), eventController.getAll);
router.get("/:id", validate({ params: idParamSchema }), eventController.getById);

export const eventRoutes = router;
