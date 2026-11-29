import bcrypt from "bcrypt";
import { AppError } from "../../utils/AppError";
import { signToken } from "../../utils/jwt";
import { authRepository } from "./auth.repository";
import type { LoginInput, SignupInput } from "./auth.validation";

const SALT_ROUNDS = 10;

export const authService = {
  async signup(input: SignupInput) {
    const existing = await authRepository.findByEmail(input.email);
    if (existing) {
      throw new AppError(409, "Email is already registered");
    }

    const hashedPassword = await bcrypt.hash(input.password, SALT_ROUNDS);

    return authRepository.create({
      name: input.name,
      email: input.email,
      password: hashedPassword,
      role: input.role,
    });
  },

  async login(input: LoginInput) {
    const user = await authRepository.findByEmail(input.email);

    // Same message for unknown email and wrong password
    const passwordMatches = user ? await bcrypt.compare(input.password, user.password) : false;
    if (!user || !passwordMatches) {
      throw new AppError(401, "Invalid email or password");
    }

    const token = signToken({ id: user.id, role: user.role });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  },
};
