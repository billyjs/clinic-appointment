import { Router, type Request, type Response } from "express";
import type Database from "better-sqlite3";
import { requireRole } from "../middleware/requireRole.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import {
  createAppointmentBodySchema,
  listAppointmentsQuerySchema,
  type ListAppointmentsQuery,
} from "../schemas/index.js";
import {
  AppointmentCreateErrorCode,
  type AppointmentCreateError,
  AppointmentService,
} from "../services/appointments.js";

function mapCreateError(error: AppointmentCreateError): { status: number; message: string } {
  switch (error.code) {
    case AppointmentCreateErrorCode.InvalidTimeRange:
      return { status: 400, message: "start must be strictly before end" };
    case AppointmentCreateErrorCode.StartInPast:
      return { status: 400, message: "Appointment start must not be in the past" };
    case AppointmentCreateErrorCode.ScheduleConflict:
      return {
        status: 409,
        message: "Requested time overlaps an existing appointment for this clinician",
      };
    case AppointmentCreateErrorCode.Internal:
      return { status: 500, message: error.detail };
  }
}

function getListQuery(req: Request): ListAppointmentsQuery {
  return (req as Request & { validatedQuery: ListAppointmentsQuery }).validatedQuery;
}

export function createAppointmentsRouter(db: Database.Database) {
  const router = Router();
  const service = new AppointmentService(db);

  router.post(
    "/",
    requireRole("patient", "admin"),
    validateBody(createAppointmentBodySchema),
    (req: Request, res: Response) => {
      const result = service.create(req.body);
      if (!result.ok) {
        const { status, message } = mapCreateError(result);
        res.status(status).json({ error: message });
        return;
      }
      res.status(201).json(result.appointment);
    }
  );

  router.get(
    "/",
    requireRole("admin"),
    validateQuery(listAppointmentsQuerySchema),
    (req: Request, res: Response) => {
      const query = getListQuery(req);
      const appointments = service.listAllUpcoming(query);
      res.json(appointments);
    }
  );

  return router;
}
