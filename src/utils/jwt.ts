import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";

export type UserRole = "attendee" | "organizer";

export interface JwtUserPayload {
  id: number;
  role: UserRole;
}

export const signToken = (payload: JwtUserPayload): string =>
  jwt.sign({ id: payload.id, role: payload.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"],
  });

/** Throws if the token is invalid, expired or has an unexpected shape. */
export const verifyToken = (token: string): JwtUserPayload => {
  const decoded = jwt.verify(token, env.jwtSecret);

  if (
    typeof decoded !== "object" ||
    decoded === null ||
    typeof decoded.id !== "number" ||
    (decoded.role !== "attendee" && decoded.role !== "organizer")
  ) {
    throw new Error("Invalid token payload");
  }

  return { id: decoded.id, role: decoded.role };
};
