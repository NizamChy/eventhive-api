/// <reference path="../types/express.d.ts" />
import type { Request, RequestHandler } from "express";
import { AppError } from "../utils/AppError";
import { verifyToken, type JwtUserPayload, type UserRole } from "../utils/jwt";

/** Accepts both "Bearer <token>" and a bare "<token>". */
const extractToken = (header: string | undefined): string | null => {
  if (!header) return null;
  const value = header.trim();
  if (!value) return null;

  const parts = value.split(/\s+/);
  if (parts.length === 2 && parts[0].toLowerCase() === "bearer") return parts[1];
  if (parts.length === 1 && parts[0].toLowerCase() !== "bearer") return parts[0];
  return null;
};

/**
 * auth()                 -> any logged-in user
 * auth("organizer")      -> organizers only
 * auth("attendee", ...)  -> any of the listed roles
 */
export const auth =
  (...allowedRoles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    const token = extractToken(req.headers.authorization);
    if (!token) {
      throw new AppError(401, "Unauthorized: authentication token is missing or malformed");
    }

    let user: JwtUserPayload;
    try {
      user = verifyToken(token);
    } catch {
      throw new AppError(401, "Unauthorized: invalid or expired token");
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
      throw new AppError(403, "Forbidden: you do not have permission to perform this action");
    }

    req.user = user;
    next();
  };

/** Returns the authenticated user set by auth(); use only behind auth(). */
export const getAuthUser = (req: Request): JwtUserPayload => {
  if (!req.user) throw new AppError(401, "Unauthorized");
  return req.user;
};
