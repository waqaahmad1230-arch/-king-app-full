import assert from "node:assert/strict";
import http from "node:http";
import { after, before, describe, it } from "node:test";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { registerKingShopRoutes, type VerifiedUser } from "../server/kingShopBackend.ts";

class InMemoryFirestoreAuth {
  private collections = new Map<string, Map<string, Record<string, any>>>();
  clear() {
    this.collections.clear();
  }
  getColMap(name: string) {
    let col = this.collections.get(name);
    if (!col) {
      col = new Map();
      this.collections.set(name, col);
    }
    return col;
  }
  doc(colName: string, id: string) {
    const self = this;
    return {
      id,
      path: `${colName}/${id}`,
      _col: colName,
      async get() {
        const data = self.getColMap(colName).get(id);
        return { id, exists: Boolean(data), data: () => (data ? structuredClone(data) : undefined) };
      },
      async set(data: Record<string, any>, opts?: { merge?: boolean }) {
        const map = self.getColMap(colName);
        if (opts?.merge && map.has(id)) {
          map.set(id, { ...map.get(id)!, ...structuredClone(data) });
        } else {
          map.set(id, structuredClone(data));
        }
      },
      async update(data: Record<string, any>) {
        const map = self.getColMap(colName);
        if (!map.has(id)) throw new Error(`NOT_FOUND: ${colName}/${id}`);
        map.set(id, { ...map.get(id)!, ...structuredClone(data) });
      },
    };
  }
  collection(colName: string) {
    const self = this;
    const filters: Array<{ field: string; op: string; val: any }> = [];
    const queryObj: any = {
      doc: (id: string) => self.doc(colName, id),
      where: (f: string, op: string, v: any) => {
        filters.push({ field: f, op, val: v });
        return queryObj;
      },
      limit: () => queryObj,
      async get() {
        let items = Array.from(self.getColMap(colName).entries()).map(([id, data]) => ({
          id,
          data: structuredClone(data),
        }));
        for (const f of filters) {
          if (f.op === "==") items = items.filter((i) => i.data[f.field] === f.val);
        }
        return { size: items.length, docs: items.map((i) => ({ id: i.id, data: () => i.data })) };
      },
    };
    return queryObj;
  }
}

describe("KING SHOP Authentication & Security Verification", () => {
  const db = new InMemoryFirestoreAuth();
  let server: http.Server;
  let baseUrl = "";

  const TEST_USERS: Record<string, VerifiedUser> = {
    "token-alice": { uid: "alice_uid", email: "alice@example.com", emailVerified: true, name: "Alice Shopper" },
    "token-bob": { uid: "bob_uid", email: "bob@example.com", emailVerified: true, name: "Bob Buyer" },
  };

  const apiReq = async (method: string, reqPath: string, token?: string, body?: any) => {
    const res = await fetch(`${baseUrl}${reqPath}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, json };
  };

  before(async () => {
    const app = express();
    const authenticate = (req: Request, res: Response, next: NextFunction) => {
      const auth = req.headers.authorization;
      if (!auth || !auth.startsWith("Bearer ")) {
        return res.status(401).json({ error: { message: "Auth required" } });
      }
      const u = TEST_USERS[auth.slice(7)];
      if (!u) return res.status(401).json({ error: { message: "Invalid token" } });
      (req as any).user = u;
      next();
    };
    const requireAdmin = (_r: Request, res: Response) => res.status(403).json({ error: { message: "Forbidden" } });

    registerKingShopRoutes(app, null, authenticate, requireAdmin, (_r: Request, _s: Response, n: NextFunction) => n(), {
      dbOverride: db as any,
      nowProvider: () => new Date("2026-12-07T12:00:00.000Z"),
    });

    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("1. Backend authorization strictly scopes profile access to authenticated user UID", async () => {
    const saveAlice = await apiReq("POST", "/api/shop/profile", "token-alice", {
      fullName: "Alice Shopper",
      phone: "03001112223",
      city: "Lahore",
      address: "Model Town, Lahore",
    });
    assert.equal(saveAlice.status, 200);

    const getBob = await apiReq("GET", "/api/shop/profile", "token-bob");
    assert.equal(getBob.status, 200);
    assert.notEqual(getBob.json.profile.fullName, "Alice Shopper");
    assert.equal(getBob.json.profile.phone, "");
  });

  it("2. Unauthorized / unauthenticated requests are rejected with 401", async () => {
    const res = await apiReq("GET", "/api/shop/profile", "token-invalid");
    assert.equal(res.status, 401);
  });

  it("3. Shared Firebase UID compatibility: same UID maps correctly across shop backend", async () => {
    const aliceProfile = await apiReq("GET", "/api/shop/profile", "token-alice");
    assert.equal(aliceProfile.status, 200);
    assert.equal(aliceProfile.json.profile.fullName, "Alice Shopper");
  });
});
