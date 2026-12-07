import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { registerKingShopRoutes, type VerifiedUser } from "../server/kingShopBackend.ts";
import { resolveProductUnitPrice } from "../src/context/CartContext.tsx";

const TEST_USERS: Record<string, VerifiedUser> = {
  "token-alice": {
    uid: "alice_shop_uid",
    email: "alice@example.com",
    emailVerified: true,
    name: "Alice Shopper",
  },
  "token-bob": {
    uid: "bob_shop_uid",
    email: "bob@example.com",
    emailVerified: true,
    name: "Bob Buyer",
  },
  "token-admin": {
    uid: "super_admin_uid",
    email: "waqaahmad1230@gmail.com",
    emailVerified: true,
    name: "KING Super Admin",
  },
};

class InMemoryFirestore {
  private collections = new Map<string, Map<string, Record<string, any>>>();
  private txQueue: Promise<any> = Promise.resolve();
  private autoIdCounter = 0;

  clear() {
    this.collections.clear();
  }

  private getColMap(name: string) {
    let col = this.collections.get(name);
    if (!col) {
      col = new Map();
      this.collections.set(name, col);
    }
    return col;
  }

  private makeSnap(id: string, data: Record<string, any> | undefined) {
    const cloned = data ? structuredClone(data) : undefined;
    return { id, exists: Boolean(cloned), data: () => cloned };
  }

  doc(colName: string, id?: string) {
    const docId = id || `auto_${++this.autoIdCounter}`;
    const self = this;
    return {
      id: docId,
      path: `${colName}/${docId}`,
      _col: colName,
      async get() {
        return self.makeSnap(docId, self.getColMap(colName).get(docId));
      },
      async set(data: Record<string, any>, opts?: { merge?: boolean }) {
        const map = self.getColMap(colName);
        if (opts?.merge && map.has(docId)) {
          map.set(docId, { ...map.get(docId)!, ...structuredClone(data) });
        } else {
          map.set(docId, structuredClone(data));
        }
      },
      async update(data: Record<string, any>) {
        const map = self.getColMap(colName);
        if (!map.has(docId)) throw new Error(`NOT_FOUND: ${colName}/${docId}`);
        map.set(docId, { ...map.get(docId)!, ...structuredClone(data) });
      },
      async delete() {
        self.getColMap(colName).delete(docId);
      },
    };
  }

  collection(colName: string) {
    const self = this;
    const filters: Array<{ field: string; op: string; val: any }> = [];
    let orderField: string | null = null;
    let orderDir: "asc" | "desc" = "asc";
    let limitCount: number | null = null;
    const queryObj: any = {
      doc(id?: string) {
        return self.doc(colName, id);
      },
      where(field: string, op: string, val: any) {
        filters.push({ field, op, val });
        return queryObj;
      },
      orderBy(field: string, dir: "asc" | "desc" = "asc") {
        orderField = field;
        orderDir = dir;
        return queryObj;
      },
      limit(n: number) {
        limitCount = n;
        return queryObj;
      },
      async get() {
        let items = Array.from(self.getColMap(colName).entries()).map(([id, data]) => ({
          id,
          data: structuredClone(data),
        }));
        for (const f of filters) {
          if (f.op === "==") items = items.filter((item) => item.data[f.field] === f.val);
        }
        if (orderField) {
          const field = orderField;
          items.sort((a, b) => {
            const av = a.data[field];
            const bv = b.data[field];
            const cmp =
              typeof av === "number" && typeof bv === "number"
                ? av - bv
                : String(av ?? "").localeCompare(String(bv ?? ""));
            return orderDir === "desc" ? -cmp : cmp;
          });
        }
        if (limitCount !== null) items = items.slice(0, limitCount);
        return {
          size: items.length,
          docs: items.map((i) => self.makeSnap(i.id, i.data)),
        };
      },
    };
    return queryObj;
  }

  async runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
    const run = async () => {
      let wrote = false;
      const staged: Array<() => void> = [];
      const self = this;
      const tx = {
        async get(ref: { _col: string; id: string }) {
          if (wrote) throw new Error("All reads must execute before writes in transaction.");
          return self.makeSnap(ref.id, self.getColMap(ref._col).get(ref.id));
        },
        set(ref: { _col: string; id: string }, data: Record<string, any>, opts?: { merge?: boolean }) {
          wrote = true;
          const payload = structuredClone(data);
          staged.push(() => {
            const map = self.getColMap(ref._col);
            if (opts?.merge && map.has(ref.id)) {
              map.set(ref.id, { ...map.get(ref.id)!, ...payload });
            } else {
              map.set(ref.id, payload);
            }
          });
        },
        update(ref: { _col: string; id: string }, data: Record<string, any>) {
          wrote = true;
          const payload = structuredClone(data);
          staged.push(() => {
            const map = self.getColMap(ref._col);
            if (!map.has(ref.id)) throw new Error(`NOT_FOUND: ${ref._col}/${ref.id}`);
            map.set(ref.id, { ...map.get(ref.id)!, ...payload });
          });
        },
        delete(ref: { _col: string; id: string }) {
          wrote = true;
          staged.push(() => {
            self.getColMap(ref._col).delete(ref.id);
          });
        },
      };
      const res = await fn(tx);
      for (const apply of staged) apply();
      return res;
    };
    const next = this.txQueue.then(run, run);
    this.txQueue = next.catch(() => {});
    return next;
  }
}

describe("KING SHOP Customer A-to-Z End-to-End Verification", () => {
  const db = new InMemoryFirestore();
  let server: http.Server;
  let baseUrl = "";
  let fixedNow = new Date("2026-12-07T12:00:00.000Z");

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
    const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
      const u = (req as any).user as VerifiedUser | undefined;
      if (!u || u.email !== "waqaahmad1230@gmail.com" || !u.emailVerified) {
        return res.status(403).json({ error: { message: "Forbidden" } });
      }
      next();
    };
    registerKingShopRoutes(app, null, authenticate, requireAdmin, (_r, _s, n) => n(), {
      dbOverride: db as any,
      nowProvider: () => fixedNow,
    });
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(async () => {
    db.clear();
    await db.collection("catalog_products").doc("phone-s24").set({
      name: "Samsung Galaxy S24 Ultra",
      category: "Mobiles",
      brand: "Samsung",
      model: "Galaxy S24 Ultra",
      ram: "12GB",
      storage: "256GB",
      color: "Titanium Gray",
      ptaStatus: "official_pta_approved",
      condition: "new",
      warranty: "1 Year Official Warranty",
      originalPrice: 320000,
      discountPrice: 289999,
      stock: 3,
      isActive: true,
    });
    await db.collection("catalog_products").doc("earbuds-pro").set({
      name: "Pro Wireless Buds",
      category: "Accessories",
      originalPrice: 15000,
      discountPrice: 12000,
      stock: 5,
      isActive: true,
    });
    await db.collection("king_shop_coupons").doc("cpn-alice-500").set({
      id: "cpn-alice-500",
      uid: "alice_shop_uid",
      code: "KING-COD500",
      title: "Rs. 500 Off Voucher",
      rewardId: "voucher_500",
      discountAmount: 500,
      minOrderAmount: 5000,
      freeDelivery: false,
      status: "active",
      expiresAtMs: Date.parse("2026-12-30T00:00:00.000Z"),
    });
  });

  it("1. COD checkout atomically validates prices/stock, reserves coupon, decrements stock, syncs profile & supports idempotent replay", async () => {
    const orderRes = await apiReq("POST", "/api/shop/checkout/cod", "token-alice", {
      items: [
        { productId: "phone-s24", quantity: 1 },
        { productId: "earbuds-pro", quantity: 2 },
      ],
      customerName: "Alice Shopper",
      customerPhone: "03001234567",
      city: "Lahore",
      deliveryAddress: "House 42, Street 7, Gulberg III",
      deliveryNotes: "Call at gate",
      couponCode: "KING-COD500",
      idempotencyKey: "cod_key_1",
    });

    assert.equal(orderRes.status, 200, JSON.stringify(orderRes.json));
    assert.equal(orderRes.json.success, true);
    assert.ok(orderRes.json.order.orderRef.startsWith("KS-"));
    assert.equal(orderRes.json.order.status, "pending_cod");
    assert.equal(orderRes.json.order.subtotal, 289999 + 12000 * 2);
    assert.equal(orderRes.json.order.discountAmount, 500);
    assert.equal(orderRes.json.order.finalTotal, 289999 + 24000 - 500);

    // Check atomic stock decrement
    const phoneSnap = await db.collection("catalog_products").doc("phone-s24").get();
    const budsSnap = await db.collection("catalog_products").doc("earbuds-pro").get();
    assert.equal(phoneSnap.data()?.stock, 2);
    assert.equal(budsSnap.data()?.stock, 3);

    // Idempotent replay returns identical order without decrementing stock a second time
    const replayRes = await apiReq("POST", "/api/shop/checkout/cod", "token-alice", {
      items: [
        { productId: "phone-s24", quantity: 1 },
        { productId: "earbuds-pro", quantity: 2 },
      ],
      customerName: "Alice Shopper",
      customerPhone: "03001234567",
      city: "Lahore",
      deliveryAddress: "House 42, Street 7, Gulberg III",
      couponCode: "KING-COD500",
      idempotencyKey: "cod_key_1",
    });
    assert.equal(replayRes.status, 200);
    assert.equal(replayRes.json.idempotentReplay, true);
    assert.equal(replayRes.json.order.orderRef, orderRes.json.order.orderRef);
    const phoneAfterReplay = await db.collection("catalog_products").doc("phone-s24").get();
    assert.equal(phoneAfterReplay.data()?.stock, 2);

    // Profile auto-synced cleanly
    const profileRes = await apiReq("GET", "/api/shop/profile", "token-alice");
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.json.profile.city, "Lahore");
    assert.equal(profileRes.json.profile.phone, "03001234567");
  });

  it("2. COD checkout rejects quantities exceeding available stock cleanly with 400", async () => {
    const res = await apiReq("POST", "/api/shop/checkout/cod", "token-bob", {
      items: [{ productId: "phone-s24", quantity: 10 }],
      customerName: "Bob Buyer",
      customerPhone: "03219876543",
      deliveryAddress: "Block B, Clifton, Karachi",
      idempotencyKey: "cod_over_stock",
    });
    assert.equal(res.status, 400, JSON.stringify(res.json));
    assert.match(String(res.json?.error?.message || ""), /does not have enough stock/i);
    const phoneSnap = await db.collection("catalog_products").doc("phone-s24").get();
    assert.equal(phoneSnap.data()?.stock, 3);
  });

  it("3. Customer orders listing isolates accounts and cancellation atomically restores stock & coupon", async () => {
    const created = await apiReq("POST", "/api/shop/checkout/cod", "token-alice", {
      items: [{ productId: "phone-s24", quantity: 2 }],
      customerName: "Alice Shopper",
      customerPhone: "03001234567",
      deliveryAddress: "Gulberg III, Lahore",
      couponCode: "KING-COD500",
      idempotencyKey: "cod_cancel_flow",
    });
    assert.equal(created.status, 200, JSON.stringify(created.json));
    const orderRef = created.json.order.orderRef;

    const aliceOrders = await apiReq("GET", "/api/shop/orders", "token-alice");
    const bobOrders = await apiReq("GET", "/api/shop/orders", "token-bob");
    assert.equal(aliceOrders.json.orders.length, 1);
    assert.equal(aliceOrders.json.orders[0].orderRef, orderRef);
    assert.equal(bobOrders.json.orders.length, 0);

    // Bob cannot cancel Alice order
    const bobCancel = await apiReq("POST", `/api/shop/orders/${orderRef}/cancel`, "token-bob", {});
    assert.equal(bobCancel.status, 403);

    // Alice cancels pending order -> stock restores 1 -> 3 and coupon becomes active again
    const cancelRes = await apiReq("POST", `/api/shop/orders/${orderRef}/cancel`, "token-alice", {});
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.json.status, "cancelled");

    const phoneAfterCancel = await db.collection("catalog_products").doc("phone-s24").get();
    assert.equal(phoneAfterCancel.data()?.stock, 3);

    const cpnAfterCancel = await db.collection("king_shop_coupons").doc("cpn-alice-500").get();
    assert.equal(cpnAfterCancel.data()?.status, "active");

    // Double cancel prevented
    const secondCancel = await apiReq("POST", `/api/shop/orders/${orderRef}/cancel`, "token-alice", {});
    assert.equal(secondCancel.status, 409);
  });

  it("4. Customer saved delivery profile persists updates securely", async () => {
    const saveRes = await apiReq("POST", "/api/shop/profile", "token-bob", {
      fullName: "Bob Empire",
      phone: "03112223344",
      city: "Islamabad",
      address: "Sector F-10/3, Street 12",
      deliveryNotes: "Ring bell twice",
    });
    assert.equal(saveRes.status, 200, JSON.stringify(saveRes.json));
    assert.equal(saveRes.json.profile.city, "Islamabad");

    const fetchRes = await apiReq("GET", "/api/shop/profile", "token-bob");
    assert.equal(fetchRes.status, 200);
    assert.equal(fetchRes.json.profile.fullName, "Bob Empire");
    assert.equal(fetchRes.json.profile.deliveryNotes, "Ring bell twice");
  });

  it("5. Standalone Cart price helper, Firestore rules, Capacitor config & White+Blue customer UI safety", () => {
    assert.equal(
      resolveProductUnitPrice({
        originalPrice: 10000,
        discountPrice: 8500,
      } as any),
      8500
    );
    assert.equal(
      resolveProductUnitPrice({
        originalPrice: 10000,
      } as any),
      10000
    );

    const rules = fs.readFileSync(path.resolve("firestore.rules"), "utf8");
    assert.ok(rules.includes("match /king_shop_customer_profiles/{docPath=**}"));
    assert.ok(rules.includes("allow read, write: if false;"));

    const cap = fs.readFileSync(path.resolve("capacitor.config.ts"), "utf8");
    assert.ok(cap.includes("com.kingshop.app"));
    assert.ok(cap.includes("KING SHOP"));

    const catalogSrc = fs.readFileSync(path.resolve("src/components/CatalogView.tsx"), "utf8");
    assert.doesNotMatch(catalogSrc, /2\.5k reviews|4\.8|1234|__TEST_ADMIN_EMAIL__/);
    assert.ok(catalogSrc.includes("Secure &amp; Reliable"));
    assert.ok(catalogSrc.includes("KING SHOP Navigation"));

    const checkoutSrc = fs.readFileSync(path.resolve("src/components/KingShopCheckoutView.tsx"), "utf8");
    assert.ok(checkoutSrc.includes("createCodOrder"));
    assert.ok(checkoutSrc.includes("Cash on Delivery (COD)"));
  });
});
