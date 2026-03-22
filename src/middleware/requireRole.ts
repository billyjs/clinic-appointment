import type { NextFunction, Request, Response } from "express";
import type { Role } from "../types.js";

function parseRole(header: string | undefined): Role | null {
  if (header === undefined || header.trim() === "") return null;
  const role = header.trim().toLowerCase();
  if (role === "patient" || role === "clinician" || role === "admin") return role;
  return null;
}

export function requireRole(...allowed: Role[]) {
  const set = new Set(allowed);
  return (req: Request, res: Response, next: NextFunction): void => {
    const raw = req.header("X-Role");
    const role = parseRole(raw);
    if (role === null) {
      res.status(403).json({
        error: "Missing or invalid X-Role header; expected patient, clinician, or admin.",
      });
      return;
    }
    if (!set.has(role)) {
      res.status(403).json({
        error: `Role '${role}' is not allowed for this operation.`,
      });
      return;
    }
    (req as Request & { role: Role }).role = role;
    next();
  };
}
