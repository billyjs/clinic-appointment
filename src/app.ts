import fs from "node:fs";
import path from "node:path";
import express from "express";
import swaggerUi from "swagger-ui-express";
import yaml from "js-yaml";
import type Database from "better-sqlite3";
import { createAppointmentsRouter } from "./routes/appointments.js";
import { createCliniciansRouter } from "./routes/clinicians.js";

export function createApp(db: Database.Database) {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  const openApiPath =
    process.env.OPENAPI_PATH ?? path.join(process.cwd(), "openapi.yaml");
  if (fs.existsSync(openApiPath)) {
    const doc = yaml.load(fs.readFileSync(openApiPath, "utf8")) as object;
    app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(doc));
  }

  app.use("/appointments", createAppointmentsRouter(db));
  app.use("/clinicians", createCliniciansRouter(db));

  return app;
}
