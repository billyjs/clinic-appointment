import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { openDatabase } from "../src/db/index.js";
import type Database from "better-sqlite3";

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3600000).toISOString();
}

describe("appointments API", () => {
  let db: Database.Database;
  let dbPath: string;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `clinic-test-${Date.now()}-${Math.random()}.db`);
    db = openDatabase(dbPath);
    app = createApp(db);
  });

  afterEach(() => {
    db.close();
    try {
      fs.unlinkSync(dbPath);
    } catch {
      /* ignore */
    }
  });

  it("creates an appointment", async () => {
    const start = hoursFromNow(10);
    const end = hoursFromNow(11);
    const res = await request(app)
      .post("/appointments")
      .set("X-Role", "patient")
      .send({
        clinicianId: "c1",
        patientId: "p1",
        start,
        end,
      });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      clinicianId: "c1",
      patientId: "p1",
      start,
      end,
    });
    expect(res.body.id).toBeDefined();
  });

  it("rejects overlapping appointments", async () => {
    const start = hoursFromNow(20);
    const end = hoursFromNow(22);
    await request(app)
      .post("/appointments")
      .set("X-Role", "patient")
      .send({ clinicianId: "c-overlap", patientId: "p1", start, end });

    const res = await request(app)
      .post("/appointments")
      .set("X-Role", "patient")
      .send({
        clinicianId: "c-overlap",
        patientId: "p2",
        start: hoursFromNow(21),
        end: hoursFromNow(23),
      });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/overlap/i);
  });

  it("allows adjacent appointments that only touch at endpoints", async () => {
    const clinicianId = "c-touch";
    const common = hoursFromNow(30);

    const first = await request(app)
      .post("/appointments")
      .set("X-Role", "patient")
      .send({
        clinicianId,
        patientId: "p1",
        start: hoursFromNow(29),
        end: common,
      });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post("/appointments")
      .set("X-Role", "patient")
      .send({
        clinicianId,
        patientId: "p2",
        start: common,
        end: hoursFromNow(31),
      });
    expect(second.status).toBe(201);
  });

  it("lists clinician appointments", async () => {
    const start = hoursFromNow(40);
    const end = hoursFromNow(41);
    await request(app)
      .post("/appointments")
      .set("X-Role", "patient")
      .send({ clinicianId: "c-list", patientId: "p1", start, end });

    const res = await request(app)
      .get("/clinicians/c-list/appointments")
      .set("X-Role", "clinician");

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
    expect(res.body[0].clinicianId).toBe("c-list");
  });

  it("filters by date range on clinician list", async () => {
    const start = hoursFromNow(50);
    const end = hoursFromNow(51);
    await request(app)
      .post("/appointments")
      .set("X-Role", "patient")
      .send({ clinicianId: "c-range", patientId: "p1", start, end });

    const from = hoursFromNow(49);
    const to = hoursFromNow(52);
    const res = await request(app)
      .get("/clinicians/c-range/appointments")
      .query({ from, to })
      .set("X-Role", "admin");

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
  });

  it("returns 404 for unknown clinician", async () => {
    const res = await request(app)
      .get("/clinicians/does-not-exist/appointments")
      .set("X-Role", "clinician");
    expect(res.status).toBe(404);
  });

  it("rejects admin listing all appointments without X-Role (403)", async () => {
    const res = await request(app).get("/appointments");
    expect(res.status).toBe(403);
  });

  it("rejects POST appointment as clinician (403)", async () => {
    const res = await request(app)
      .post("/appointments")
      .set("X-Role", "clinician")
      .send({
        clinicianId: "c1",
        patientId: "p1",
        start: hoursFromNow(60),
        end: hoursFromNow(61),
      });
    expect(res.status).toBe(403);
  });

  it("allows admin to list all upcoming appointments", async () => {
    const start = hoursFromNow(70);
    const end = hoursFromNow(71);
    await request(app)
      .post("/appointments")
      .set("X-Role", "patient")
      .send({ clinicianId: "c-admin", patientId: "p1", start, end });

    const res = await request(app).get("/appointments").set("X-Role", "admin");
    expect(res.status).toBe(200);
    const found = res.body.some(
      (a: { clinicianId: string }) => a.clinicianId === "c-admin"
    );
    expect(found).toBe(true);
  });
});
