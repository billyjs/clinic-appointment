import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { requireRole } from "./requireRole.js";
import type { Role } from "../types.js";

function makeReq(headerValue: string | undefined): Request {
  return {
    header: (name: string) => (name === "X-Role" ? headerValue : undefined),
  } as Request;
}

function makeRes(): Response {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  return res as unknown as Response;
}

describe("requireRole", () => {
  it("returns 403 when X-Role is missing", () => {
    const req = makeReq(undefined);
    const res = makeRes();
    const next = vi.fn() as NextFunction;
    requireRole("patient")(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 403 when X-Role is empty", () => {
    const req = makeReq("   ");
    const res = makeRes();
    const next = vi.fn() as NextFunction;
    requireRole("admin")(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 403 for unknown role string", () => {
    const req = makeReq("superuser");
    const res = makeRes();
    const next = vi.fn() as NextFunction;
    requireRole("patient")(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("calls next and sets req.role when role is allowed (case-insensitive)", () => {
    const req = makeReq(" PaTiEnt ") as Request & { role?: Role };
    const res = makeRes();
    const next = vi.fn() as NextFunction;
    requireRole("patient")(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(req.role).toBe("patient");
    expect(res.status).not.toHaveBeenCalled();
  });

  it("returns 403 when role is valid but not in allowed set", () => {
    const req = makeReq("patient");
    const res = makeRes();
    const next = vi.fn() as NextFunction;
    requireRole("admin")(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.stringContaining("not allowed") })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("allows any of multiple roles", () => {
    const res = makeRes();
    const next = vi.fn() as NextFunction;
    const middleware = requireRole("clinician", "admin");
    const req1 = makeReq("clinician") as Request & { role?: Role };
    middleware(req1, res, next);
    const req2 = makeReq("admin") as Request & { role?: Role };
    middleware(req2, res, next);
    expect(next).toHaveBeenCalledTimes(2);
    expect(req1.role).toBe("clinician");
    expect(req2.role).toBe("admin");
  });
});
