import { Router, type Request, type Response } from "express";
import type Database from "better-sqlite3";
import { requireRole } from "../middleware/requireRole.js";
import { validateQuery } from "../middleware/validate.js";
import {
  listAppointmentsQuerySchema,
  type ListAppointmentsQuery,
} from "../schemas/index.js";
import { AppointmentService } from "../services/appointments.js";

function getListQuery(req: Request): ListAppointmentsQuery {
  return (req as Request & { validatedQuery: ListAppointmentsQuery }).validatedQuery;
}

export function createCliniciansRouter(db: Database.Database) {
  const router = Router();
  const service = new AppointmentService(db);

  router.get(
    "/:id/appointments",
    requireRole("clinician", "admin"),
    validateQuery(listAppointmentsQuerySchema),
    (req: Request, res: Response) => {
      const raw = req.params.id;
      const id = Array.isArray(raw) ? raw[0] : raw;
      if (!id || id.trim() === "") {
        res.status(400).json({ error: "Invalid clinician id" });
        return;
      }
      if (!service.clinicianExists(id)) {
        res.status(404).json({ error: "Clinician not found" });
        return;
      }
      const query = getListQuery(req);
      const appointments = service.listForClinician(id, query);
      res.json(appointments);
    }
  );

  return router;
}
