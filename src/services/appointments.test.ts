import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type Database from "better-sqlite3";
import { openDatabase } from "../db/index.js";
import { AppointmentCreateErrorCode, AppointmentService } from "./appointments.js";

function hoursFrom(base: Date, h: number): string {
  return new Date(base.getTime() + h * 3_600_000).toISOString();
}

describe("AppointmentService", () => {
  let db: Database.Database;
  const frozen = new Date("2030-06-15T12:00:00.000Z");

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(frozen);
    db = openDatabase(":memory:");
  });

  afterEach(() => {
    db.close();
    vi.useRealTimers();
  });

  function createInput(overrides: Partial<{ start: string; end: string; clinicianId: string; patientId: string }> = {}) {
    return {
      clinicianId: "doc-1",
      patientId: "pat-1",
      start: hoursFrom(frozen, 24),
      end: hoursFrom(frozen, 25),
      ...overrides,
    };
  }

  it("create succeeds and persists clinician", () => {
    const appointmentService = new AppointmentService(db);
    const result = appointmentService.create(createInput());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.appointment.clinicianId).toBe("doc-1");
    expect(appointmentService.clinicianExists("doc-1")).toBe(true);
  });

  it("create returns INVALID_TIME_RANGE when start is not strictly before end", () => {
    const time = hoursFrom(frozen, 10);
    const result = new AppointmentService(db).create(
      createInput({
        start: time,
        end: time,
      })
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe(AppointmentCreateErrorCode.InvalidTimeRange);
  });

  it("create returns START_IN_PAST when start is in the past", () => {
    const result = new AppointmentService(db).create(
      createInput({
        start: "2020-01-01T00:00:00.000Z",
        end: "2020-01-01T01:00:00.000Z",
      })
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe(AppointmentCreateErrorCode.StartInPast);
  });

  it("create returns SCHEDULE_CONFLICT when intervals overlap", () => {
    const appointmentService = new AppointmentService(db);
    const input = createInput({ clinicianId: "doc-overlap" });
    expect(appointmentService.create(input).ok).toBe(true);
    const result = appointmentService.create(
      createInput({
        clinicianId: "doc-overlap",
        patientId: "pat-2",
        start: hoursFrom(frozen, 24.5),
        end: hoursFrom(frozen, 26),
      })
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe(AppointmentCreateErrorCode.ScheduleConflict);
  });

  it("create allows different clinicians to have overlapping appointments", () => {
    const appointmentService = new AppointmentService(db);
    const input = createInput({ clinicianId: "doc-overlap" });
    expect(appointmentService.create(input).ok).toBe(true);
    const result = appointmentService.create(
      createInput({
        clinicianId: "doc-overlap-2",
        start: hoursFrom(frozen, 24.5),
        end: hoursFrom(frozen, 26),
      })
    );
    expect(result.ok).toBe(true);
  });

  it("create allows adjacent slots (touching endpoints)", () => {
    const appointmentService = new AppointmentService(db);
    const common = hoursFrom(frozen, 30);
    expect(
      appointmentService.create(
        createInput({
          clinicianId: "doc-touch",
          start: hoursFrom(frozen, 29),
          end: common,
        })
      ).ok
    ).toBe(true);
    const result = appointmentService.create(
      createInput({
        clinicianId: "doc-touch",
        patientId: "pat-2",
        start: common,
        end: hoursFrom(frozen, 31),
      })
    );
    expect(result.ok).toBe(true);
  });

  it("clinicianExists is false before insert and true after create", () => {
    const appointmentService = new AppointmentService(db);
    expect(appointmentService.clinicianExists("doc-new")).toBe(false);
    expect(appointmentService.create(createInput({ clinicianId: "doc-new" })).ok).toBe(true);
    expect(appointmentService.clinicianExists("doc-new")).toBe(true);
  });

  it("listForClinician returns appointments for that clinician", () => {
    const appointmentService = new AppointmentService(db);
    const start = hoursFrom(frozen, 40);
    const end = hoursFrom(frozen, 41);
    appointmentService.create(createInput({ clinicianId: "doc-list", start, end }));
    const rows = appointmentService.listForClinician("doc-list", {});
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      clinicianId: "doc-list",
      patientId: "pat-1",
      start,
      end,
    });
    expect(rows[0].id).toBeDefined();
    expect(rows[0].createdAt).toBeDefined();
  });

  it("listAllUpcoming returns appointments from all clinicians", () => {
    const appointmentService = new AppointmentService(db);
    appointmentService.create(createInput({ clinicianId: "a", start: hoursFrom(frozen, 50), end: hoursFrom(frozen, 51) }));
    appointmentService.create(createInput({ clinicianId: "b", start: hoursFrom(frozen, 52), end: hoursFrom(frozen, 53) }));
    appointmentService.create(createInput({ clinicianId: "c", start: hoursFrom(frozen, 50), end: hoursFrom(frozen, 51) }));
    const rows = appointmentService.listAllUpcoming({});
    expect(rows.length).toEqual(3);
  });
});
