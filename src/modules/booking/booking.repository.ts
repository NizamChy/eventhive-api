import { pool } from "../../config/db";
import type { Queryable } from "../../utils/transaction";

export type BookingStatus = "confirmed" | "cancelled";

export interface BookingRow {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string; // NUMERIC(10,2) -> string, e.g. "3000.00"
  status: BookingStatus;
  created_at: Date;
  updated_at: Date;
}

interface BookingWithEventRow {
  id: number;
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
  event_id: number;
  event_title: string;
  event_date: Date;
  event_location: string;
}

const BOOKING_COLUMNS =
  "id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at";

export const bookingRepository = {
  /** total_price is calculated by PostgreSQL (NUMERIC math, no float rounding). */
  async create(
    data: { event_id: number; attendee_id: number; tickets_booked: number; unit_price: string },
    db: Queryable,
  ): Promise<BookingRow> {
    const { rows } = await db.query<BookingRow>(
      `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
       VALUES ($1, $2, $3::int, $4::numeric * $3::int, 'confirmed')
       RETURNING ${BOOKING_COLUMNS}`,
      [data.event_id, data.attendee_id, data.tickets_booked, data.unit_price],
    );
    return rows[0];
  },

  /** Positive delta frees seats, negative delta reserves them. */
  async adjustAvailableSeats(eventId: number, delta: number, db: Queryable): Promise<void> {
    await db.query(`UPDATE events SET available_seats = available_seats + $1 WHERE id = $2`, [
      delta,
      eventId,
    ]);
  },

  async findById(id: number, db: Queryable = pool): Promise<BookingRow | null> {
    const { rows } = await db.query<BookingRow>(
      `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  },

  async findByIdForUpdate(id: number, db: Queryable): Promise<BookingRow | null> {
    const { rows } = await db.query<BookingRow>(
      `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1 FOR UPDATE`,
      [id],
    );
    return rows[0] ?? null;
  },

  async markCancelled(id: number, db: Queryable): Promise<BookingRow> {
    const { rows } = await db.query<BookingRow>(
      `UPDATE bookings SET status = 'cancelled'
       WHERE id = $1
       RETURNING ${BOOKING_COLUMNS}`,
      [id],
    );
    return rows[0];
  },

  async findByAttendee(attendeeId: number) {
    const { rows } = await pool.query<BookingWithEventRow>(
      `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
              e.id AS event_id, e.title AS event_title,
              e.date AS event_date, e.location AS event_location
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.attendee_id = $1
       ORDER BY b.created_at DESC, b.id DESC`,
      [attendeeId],
    );

    // Shape the flat JOIN rows into the nested response structure
    return rows.map((row) => ({
      id: row.id,
      event: {
        id: row.event_id,
        title: row.event_title,
        date: row.event_date,
        location: row.event_location,
      },
      tickets_booked: row.tickets_booked,
      total_price: row.total_price,
      status: row.status,
      created_at: row.created_at,
    }));
  },
};
