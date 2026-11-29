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

const UPDATABLE_COLUMNS = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "available_seats",
  "price",
] as const;

type UpdatableColumn = (typeof UPDATABLE_COLUMNS)[number];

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

  /** Total tickets held by confirmed bookings of an event. */
  async countSoldTickets(eventId: number, db: Queryable = pool): Promise<number> {
    const { rows } = await db.query<{ sold: number }>(
      `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
       FROM bookings
       WHERE event_id = $1 AND status = 'confirmed'`,
      [eventId],
    );
    return rows[0].sold;
  },

  async hasConfirmedBookings(eventId: number, db: Queryable = pool): Promise<boolean> {
    const { rows } = await db.query<{ exists: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed'
       ) AS exists`,
      [eventId],
    );
    return rows[0].exists;
  },

  /**
   * Updates only the given columns. Column names come from a fixed
   * whitelist (never from user input) and every value is a $n parameter.
   */
  async update(id: number, fields: Partial<Record<UpdatableColumn, unknown>>, db: Queryable = pool) {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    for (const column of UPDATABLE_COLUMNS) {
      if (fields[column] !== undefined) {
        values.push(fields[column]);
        setClauses.push(`${column} = $${values.length}`);
      }
    }

    values.push(id);
    const { rows } = await db.query<EventRow>(
      `UPDATE events SET ${setClauses.join(", ")}
       WHERE id = $${values.length}
       RETURNING ${EVENT_COLUMNS}`,
      values,
    );
    return rows[0] ?? null;
  },

  async delete(id: number, db: Queryable = pool): Promise<void> {
    await db.query(`DELETE FROM events WHERE id = $1`, [id]);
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
