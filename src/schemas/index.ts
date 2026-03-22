import { z } from "zod";

const isoDateTime = z
  .string()
  .min(1)
  .refine((s) => !Number.isNaN(Date.parse(s)), {
    message: "Must be a valid ISO 8601 datetime",
  });

export const createAppointmentBodySchema = z
  .object({
    clinicianId: z.string().min(1),
    patientId: z.string().min(1),
    start: isoDateTime,
    end: isoDateTime,
    clinicianName: z.string().optional(),
    patientName: z.string().optional(),
  })
  .strict();

export type CreateAppointmentBody = z.infer<typeof createAppointmentBodySchema>;

export const listAppointmentsQuerySchema = z
  .object({
    from: isoDateTime.optional(),
    to: isoDateTime.optional(),
    limit: z.coerce.number().int().positive().max(500).optional(),
    offset: z.coerce.number().int().min(0).optional(),
  })
  .strict();

export type ListAppointmentsQuery = z.infer<typeof listAppointmentsQuerySchema>;
