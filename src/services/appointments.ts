import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import type { CreateAppointmentBody } from "../schemas/index.js";
import { Appointment } from "../types.js";

export const AppointmentCreateErrorCode = {
  InvalidTimeRange: "INVALID_TIME_RANGE",
  StartInPast: "START_IN_PAST",
  ScheduleConflict: "SCHEDULE_CONFLICT",
  Internal: "INTERNAL",
} as const;

export type AppointmentCreateErrorCode =
  (typeof AppointmentCreateErrorCode)[keyof typeof AppointmentCreateErrorCode];

export type AppointmentCreateError =
  | { code: typeof AppointmentCreateErrorCode.InvalidTimeRange }
  | { code: typeof AppointmentCreateErrorCode.StartInPast }
  | { code: typeof AppointmentCreateErrorCode.ScheduleConflict }
  | { code: typeof AppointmentCreateErrorCode.Internal; detail: string };

export type CreateAppointmentResult =
  | { ok: true; appointment: Appointment }
  | ({ ok: false } & AppointmentCreateError);

interface AppointmentRow {
  id: string;
  clinician_id: string;
  patient_id: string;
  start: string;
  end: string;
  created_at: string;
}

function rowToAppointment(row: AppointmentRow): Appointment {
  return {
    id: row.id,
    clinicianId: row.clinician_id,
    patientId: row.patient_id,
    start: row.start,
    end: row.end,
    createdAt: row.created_at,
  };
}

export class AppointmentService {
  constructor(private readonly db: Database.Database) {}

  create(input: CreateAppointmentBody): CreateAppointmentResult {
    const start = new Date(input.start);
    const end = new Date(input.end);
    const now = new Date();

    if (!(start.getTime() < end.getTime())) {
      return { ok: false, code: AppointmentCreateErrorCode.InvalidTimeRange };
    }

    if (start.getTime() < now.getTime()) {
      return { ok: false, code: AppointmentCreateErrorCode.StartInPast };
    }

    try {
      const result = this.db.transaction(() => {
        this.db
          .prepare(
            `INSERT INTO clinicians (id, name) VALUES (?, ?)
             ON CONFLICT(id) DO UPDATE SET name = COALESCE(excluded.name, clinicians.name)`
          )
          .run(input.clinicianId, input.clinicianName ?? null);

        this.db
          .prepare(
            `INSERT INTO patients (id, name) VALUES (?, ?)
             ON CONFLICT(id) DO UPDATE SET name = COALESCE(excluded.name, patients.name)`
          )
          .run(input.patientId, input.patientName ?? null);

        const overlap = this.db
          .prepare(
            `SELECT 1 AS x FROM appointments
             WHERE clinician_id = ?
               AND start < ?
               AND end > ?
             LIMIT 1`
          )
          .get(input.clinicianId, input.end, input.start) as { x: number } | undefined;

        if (overlap) {
          return { conflict: true as const };
        }

        const id = randomUUID();
        this.db
          .prepare(
            `INSERT INTO appointments (id, clinician_id, patient_id, start, end)
             VALUES (?, ?, ?, ?, ?)`
          )
          .run(id, input.clinicianId, input.patientId, input.start, input.end);

        const row = this.db
          .prepare(`SELECT * FROM appointments WHERE id = ?`)
          .get(id) as AppointmentRow;
        return { conflict: false as const, row };
      })();

      if (result.conflict) {
        return { ok: false, code: AppointmentCreateErrorCode.ScheduleConflict };
      }

      return { ok: true as const, appointment: rowToAppointment(result.row) };
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      return { ok: false, code: AppointmentCreateErrorCode.Internal, detail };
    }
  }

  clinicianExists(clinicianId: string): boolean {
    const row = this.db
      .prepare(`SELECT 1 AS x FROM clinicians WHERE id = ?`)
      .get(clinicianId) as { x: number } | undefined;
    return row !== undefined;
  }

  listForClinician(
    clinicianId: string,
    query: { from?: string; to?: string; limit?: number; offset?: number }
  ): Appointment[] {
    const nowIso = new Date().toISOString();
    const lower = query.from ?? nowIso;
    const limit = query.limit ?? 100;
    const offset = query.offset ?? 0;

    let appointments: AppointmentRow[]

    if (query.to !== undefined) {
      const statement = this.db.prepare(
        `SELECT * FROM appointments
         WHERE clinician_id = ?
           AND start >= ?
           AND start <= ?
         ORDER BY start ASC
         LIMIT ? OFFSET ?`
      );
      appointments = statement.all(clinicianId, lower, query.to, limit, offset) as AppointmentRow[];
    } else {
      const statement = this.db.prepare(
        `SELECT * FROM appointments
         WHERE clinician_id = ?
           AND start >= ?
         ORDER BY start ASC
         LIMIT ? OFFSET ?`
      );
      appointments = statement.all(clinicianId, lower, limit, offset) as AppointmentRow[];
    }

    return appointments.map(rowToAppointment);
  }

  listAllUpcoming(query: { from?: string; to?: string; limit?: number; offset?: number }): Appointment[] {
    const nowIso = new Date().toISOString();
    const lower = query.from ?? nowIso;
    const limit = query.limit ?? 100;
    const offset = query.offset ?? 0;

    let appointments: AppointmentRow[]

    if (query.to !== undefined) {
      const statement = this.db.prepare(
        `SELECT * FROM appointments
         WHERE start >= ?
           AND start <= ?
         ORDER BY start ASC
         LIMIT ? OFFSET ?`
      );
      appointments = statement.all(lower, query.to, limit, offset) as AppointmentRow[];
    } else {
      const statement = this.db.prepare(
        `SELECT * FROM appointments
         WHERE start >= ?
         ORDER BY start ASC
         LIMIT ? OFFSET ?`
      );
      appointments = statement.all(lower, limit, offset) as AppointmentRow[];
    }

    return appointments.map(rowToAppointment);
  }
}
