import { pool } from "../../config/db";
import type { UserRole } from "../../utils/jwt";

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export interface UserWithPassword extends PublicUser {
  password: string;
}

const PUBLIC_COLUMNS = "id, name, email, role, created_at, updated_at";

export const authRepository = {
  async findByEmail(email: string): Promise<UserWithPassword | null> {
    const { rows } = await pool.query<UserWithPassword>(
      `SELECT ${PUBLIC_COLUMNS}, password FROM users WHERE email = $1`,
      [email],
    );
    return rows[0] ?? null;
  },

  async create(data: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }): Promise<PublicUser> {
    const { rows } = await pool.query<PublicUser>(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING ${PUBLIC_COLUMNS}`,
      [data.name, data.email, data.password, data.role],
    );
    return rows[0];
  },
};
