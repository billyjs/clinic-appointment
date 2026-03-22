export type Role = "patient" | "clinician" | "admin";

export type Appointment = {
  id: string;
  clinicianId: string;
  patientId: string;
  start: string;
  end: string;
  createdAt: string;
}
