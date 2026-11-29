import type { Request, Response } from "express";
import { sendResponse } from "../../utils/sendResponse";
import { authService } from "./auth.service";

export const authController = {
  async signup(req: Request, res: Response) {
    const user = await authService.signup(req.body);
    sendResponse(res, 201, "User registered successfully", user);
  },

  async login(req: Request, res: Response) {
    const result = await authService.login(req.body);
    sendResponse(res, 200, "Login successful", result);
  },
};
