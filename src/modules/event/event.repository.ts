import { pool } from "../../config/db";
import type { Queryable } from "../../utils/transaction";

export interface EventRow {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string; // NUMERIC(10,2) comes back from pg as a string, e.g. "1500.00"
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export const EVENT_COLUMNS = `id, title, description, category, date, location,
  total_seats, available_seats, price, organizer_id, created_at, updated_at`;

/** Escape LIKE wildcards (% and _) so user input is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (ch) => "\\" + ch);

export const eventRepository = {
  async create(data: {
    title: string;
    description: string;
    category: string;
    date: Date;
    location: string;
    total_seats: number;
    price: number;
    organizer_id: number;
  }): Promise<EventRow> {
    const { rows } = await pool.query<EventRow>(
      `INSERT INTO events
         (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
       VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
       RETURNING ${EVENT_COLUMNS}`,
      [
        data.title,
        data.description,
        data.category,
        data.date,
        data.location,
        data.total_seats,
        data.price,
        data.organizer_id,
      ],
    );
    return rows[0];
  },

  async findAll(search?: string): Promise<EventRow[]> {
    if (search) {
      const { rows } = await pool.query<EventRow>(
        `SELECT ${EVENT_COLUMNS} FROM events
         WHERE title ILIKE $1 OR description ILIKE $1
         ORDER BY created_at DESC, id DESC`,
        [`%${escapeLike(search)}%`],
      );
      return rows;
    }

    const { rows } = await pool.query<EventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events ORDER BY created_at DESC, id DESC`,
    );
    return rows;
  },

  async findById(id: number, db: Queryable = pool): Promise<EventRow | null> {
    const { rows } = await db.query<EventRow>(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1`, [
      id,
    ]);
    return rows[0] ?? null;
  },

  /** Locks the event row until the surrounding transaction ends. */
  async findByIdForUpdate(id: number, db: Queryable): Promise<EventRow | null> {
    const { rows } = await db.query<EventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1 FOR UPDATE`,
      [id],
    );
    return rows[0] ?? null;
  },

  async findOrganizer(
    organizerId: number,
  ): Promise<{ id: number; name: string; email: string } | null> {
    const { rows } = await pool.query<{ id: number; name: string; email: string }>(
      `SELECT id, name, email FROM users WHERE id = $1`,
      [organizerId],
    );
    return rows[0] ?? null;
  },
};
