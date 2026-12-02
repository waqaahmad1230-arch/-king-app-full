import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import type { Root } from 'react-dom/client';
import { registerKingPlayRoutes, type KingPlayVerifiedUser } from '../server/kingPlayBackend.ts';
// Import Firebase client module BEFORE attaching window globals so browser persistence/getDocFromServer probes stay inactive
import { auth } from '../src/firebase.ts';

const SUPER_ADMIN_EMAIL = 'waqaahmad1230@gmail.com';
const SUPER_ADMIN_USER: KingPlayVerifiedUser = {
  uid: 'super_admin_uid',
  email: SUPER_ADMIN_EMAIL,
  emailVerified: true,
  name: 'KING Super Admin',
};

class UiTestFirestore {
  collections = new Map<string, Map<string, Record<string, any>>>();
  txQueue: Promise<any> = Promise.resolve();

  getCol(name: string) {
    let m = this.collections.get(name);
    if (!m) {
      m = new Map();
      this.collections.set(name, m);
    }
    return m;
  }

  snap(id: string, data?: any) {
    const cloned = data ? structuredClone(data) : undefined;
    return { id, exists: Boolean(cloned), data: () => cloned };
  }

  collection(col: string) {
    const self = this;
    const map = this.getCol(col);
    const filters: Array<{ field: string; val: any }> = [];
    let orderByField: string | null = null;
    let orderByDir: 'asc' | 'desc' = 'asc';
    let startAfterSnap: any = null;
    let limitCount: number | null = null;

    const cmp = (a: any, b: any, aid: string, bid: string, dir: 'asc' | 'desc') => {
      let c = a < b ? -1 : a > b ? 1 : aid.localeCompare(bid);
      return dir === 'desc' ? -c : c;
    };

    const q: any = {
      doc(id?: string) {
        const docId = id || `auto_${Math.random().toString(36).slice(2, 10)}`;
        return {
          id: docId,
          _col: col,
          async get() {
            return self.snap(docId, map.get(docId));
          },
          async set(data: any, opts?: { merge?: boolean }) {
            const p = structuredClone(data);
            if (opts?.merge && map.has(docId)) map.set(docId, { ...map.get(docId), ...p });
            else map.set(docId, p);
          },
          async update(data: any) {
            if (!map.has(docId)) throw new Error('NOT_FOUND');
            map.set(docId, { ...map.get(docId), ...structuredClone(data) });
          },
        };
      },
      where(field: string, _op: string, val: any) {
        filters.push({ field, val });
        return q;
      },
      orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
        orderByField = field;
        orderByDir = dir;
        return q;
      },
      startAfter(s: any) {
        startAfterSnap = s;
        return q;
      },
      limit(n: number) {
        limitCount = n;
        return q;
      },
      async get() {
        let items = Array.from(map.entries()).map(([id, data]) => ({ id, data: structuredClone(data) }));
        for (const f of filters) items = items.filter((i) => i.data[f.field] === f.val);
        if (orderByField) {
          const f = orderByField;
          items = items.filter((i) => i.data[f] !== undefined);
          items.sort((a, b) => cmp(a.data[f], b.data[f], a.id, b.id, orderByDir));
          if (startAfterSnap) {
            const cd = startAfterSnap.data?.();
            const cid = String(startAfterSnap.id || '');
            if (cd && cd[f] !== undefined) {
              items = items.filter((i) => cmp(i.data[f], cd[f], i.id, cid, orderByDir) > 0);
            }
          }
        }
        if (limitCount !== null) items = items.slice(0, limitCount);
        return { size: items.length, docs: items.map((i) => self.snap(i.id, i.data)) };
      },
    };
    return q;
  }

  async runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
    const run = async () => {
      const staged: Array<() => void> = [];
      const self = this;
      const tx = {
        async get(ref: { _col: string; id: string }) {
          return self.snap(ref.id, self.getCol(ref._col).get(ref.id));
        },
        set(ref: { _col: string; id: string }, data: any, opts?: { merge?: boolean }) {
          const p = structuredClone(data);
          staged.push(() => {
            const m = self.getCol(ref._col);
            if (opts?.merge && m.has(ref.id)) m.set(ref.id, { ...m.get(ref.id)!, ...p });
            else m.set(ref.id, p);
          });
        },
        update(ref: { _col: string; id: string }, data: any) {
          const p = structuredClone(data);
          staged.push(() => {
            const m = self.getCol(ref._col);
            if (!m.has(ref.id)) throw new Error('NOT_FOUND');
            m.set(ref.id, { ...m.get(ref.id)!, ...p });
          });
        },
      };
      const res = await fn(tx);
      for (const s of staged) s();
      return res;
    };
    const next = this.txQueue.then(run, run);
    this.txQueue = next.catch(() => {});
    return next;
  }
}

async function flushUi(ms = 20) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

async function waitFor(predicate: () => boolean | void, timeoutMs = 3000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await flushUi(15);
    try {
      if (predicate()) return;
    } catch {
      // keep polling until deadline
    }
  }
  assert.ok(predicate(), `Timed out waiting for DOM condition after ${timeoutMs}ms`);
}

function findButtonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const buttons = Array.from(container.querySelectorAll('button'));
  const match = buttons.find((b) => (b.textContent || '').includes(text));
  assert.ok(match, `Expected button containing "${text}" in DOM`);
  return match;
}

describe('KING PLAY — Phase 3B.8 Interactive Admin UI DOM Tests', () => {
  let dom: JSDOM;
  let root: Root;
  let container: HTMLElement;
  let server: http.Server;
  let baseUrl: string;
  let db: UiTestFirestore;
  let origFetch: typeof globalThis.fetch;
  const toasts: string[] = [];

  before(async () => {
    db = new UiTestFirestore();
    const baseMs = Date.parse('2026-11-30T09:00:00.000Z');
    // Seed 55 alerts (51 INFO/acknowledged + 3 CRITICAL/active + 1 WARNING/active) to test pagination + filters + ack
    for (let i = 0; i < 51; i++) {
      const ts = new Date(baseMs + i * 1000).toISOString();
      await db.collection('king_play_security_alerts').doc(`kpa_ui_info_${i}`).set({
        id: `kpa_ui_info_${i}`,
        eventType: 'info_probe',
        severity: 'INFO',
        createdAt: ts,
        lastSeenAt: ts,
        summary: `Historical info alert ${i}`,
        occurrenceCount: 1,
        status: 'acknowledged',
        acknowledgedBy: SUPER_ADMIN_EMAIL,
        acknowledgedAt: ts,
        dedupKey: `ui_info:${i}`,
      });
    }
    for (let i = 0; i < 3; i++) {
      const ts = new Date(baseMs + (200 + i) * 1000).toISOString();
      await db.collection('king_play_security_alerts').doc(`kpa_ui_crit_${i}`).set({
        id: `kpa_ui_crit_${i}`,
        eventType: 'ssv_invalid_signature',
        severity: 'CRITICAL',
        createdAt: ts,
        lastSeenAt: ts,
        summary: `Critical signature breach #${i}`,
        occurrenceCount: 3,
        status: 'active',
        dedupKey: `ui_crit:${i}`,
      });
    }
    await db.collection('king_play_security_alerts').doc('kpa_ui_warn_0').set({
      id: 'kpa_ui_warn_0',
      eventType: 'quota_abuse',
      severity: 'WARNING',
      createdAt: new Date(baseMs + 150 * 1000).toISOString(),
      lastSeenAt: new Date(baseMs + 150 * 1000).toISOString(),
      summary: 'Quota burst detected for alice',
      occurrenceCount: 2,
      status: 'active',
      dedupKey: 'ui_warn:0',
    });

    // Seed 55 SSV events and 55 Audit logs for independent log cursor pagination tests
    for (let i = 0; i < 55; i++) {
      const ts = new Date(baseMs + i * 2000).toISOString();
      const txId = `tx_ui_${String(i).padStart(3, '0')}`;
      await db.collection('king_play_ssv_events').doc(txId).set({
        transactionId: txId,
        intentId: `kpi_ui_${i}`,
        uid: 'alice_uid_123',
        gameId: 'chess-practice',
        grantedBenefitType: 'hint',
        signatureVerified: true,
        processedAt: ts,
      });

      const aId = `audit_ui_${String(i).padStart(3, '0')}`;
      await db.collection('king_play_audit_logs').doc(aId).set({
        id: aId,
        eventType: 'admin_settings_updated',
        actorUid: 'super_admin_uid',
        actorEmail: SUPER_ADMIN_EMAIL,
        reason: `Seeded audit entry #${i}`,
        createdAt: ts,
      });
    }

    const app = express();
    const authMw = (req: Request, res: Response, next: NextFunction) => {
      if (req.headers.authorization !== 'Bearer token-admin') {
        return res.status(401).json({ error: { message: 'Unauthorized' } });
      }
      (req as any).user = SUPER_ADMIN_USER;
      next();
    };
    const superMw = (_req: Request, _res: Response, next: NextFunction) => next();
    const passLimiter = (_req: Request, _res: Response, next: NextFunction) => next();

    registerKingPlayRoutes(app, null, authMw, superMw, passLimiter, {
      dbOverride: db as any,
      nowProvider: () => new Date('2026-11-30T10:30:00.000Z'),
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
        resolve();
      });
    });

    // Attach JSDOM globals
    dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
      url: 'http://localhost:3000',
    });
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    (globalThis as any).window = dom.window;
    (globalThis as any).document = dom.window.document;
    (globalThis as any).HTMLElement = dom.window.HTMLElement;
    (globalThis as any).HTMLInputElement = dom.window.HTMLInputElement;
    (globalThis as any).HTMLSelectElement = dom.window.HTMLSelectElement;
    (globalThis as any).HTMLTextAreaElement = dom.window.HTMLTextAreaElement;
    (globalThis as any).HTMLButtonElement = dom.window.HTMLButtonElement;
    (globalThis as any).Node = dom.window.Node;
    (globalThis as any).Event = dom.window.Event;
    Object.defineProperty(globalThis, 'navigator', {
      value: { clipboard: { writeText: async () => {} }, userAgent: 'jsdom' },
      configurable: true,
    });

    Object.defineProperty(auth, 'currentUser', {
      value: { getIdToken: async () => 'token-admin' },
      configurable: true,
    });

    origFetch = globalThis.fetch;
    globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (urlStr.startsWith('/api/')) {
        return origFetch(`${baseUrl}${urlStr}`, init);
      }
      return origFetch(input, init);
    };

    // Import react-dom/client & UI component AFTER attaching window/document so React detects DOM input events properly
    const [{ createRoot }, { KingPlayAdminSection }] = await Promise.all([
      import('react-dom/client'),
      import('../src/components/KingPlayAdminSection.tsx'),
    ]);

    container = dom.window.document.getElementById('root')!;
    await act(async () => {
      root = createRoot(container);
      root.render(
        React.createElement(KingPlayAdminSection, {
          isSuperAdminAuthed: true,
          showToast: (msg: string) => toasts.push(msg),
          allGames: [
            { id: 'chess-practice', title: 'Chess Practice', category: 'Strategy' },
            { id: 'AbCdEfGh1234567890Xy', title: 'Mixed Catalog Game', category: 'Arcade' },
            { id: 'SPIN', title: 'Forbidden Spin', category: 'Casino' },
          ],
        })
      );
    });
    await waitFor(() => container.textContent?.includes('KING PLAY Management Console'));
  });

  after(async () => {
    await act(async () => {
      root.unmount();
    });
    globalThis.fetch = origFetch;
    await new Promise<void>((resolve) => server.close(() => resolve()));
    dom.window.close();
  });

  it('1. Loads live settings & updates Hint Daily Limit via Benefits & Limits UI', async () => {
    assert.ok(container.textContent?.includes('KING PLAY Management Console'));

    await act(async () => {
      findButtonByText(container, 'Benefits & Limits').click();
    });
    await waitFor(() => container.textContent?.includes('Hint Daily Limit'));

    const labels = Array.from(container.querySelectorAll('label'));
    const hintLabel = labels.find((l) => (l.textContent || '').includes('Hint Daily Limit'));
    assert.ok(hintLabel, 'Expected Hint Daily Limit input label');
    const hintInput = hintLabel.parentElement?.querySelector('input') as HTMLInputElement;
    assert.ok(hintInput);
    assert.equal(hintInput.value, '3');

    const nativeInputSetter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      nativeInputSetter.call(hintInput, '6');
      hintInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    });
    await waitFor(() => container.textContent?.includes('Save Changes'));

    const saveBtn = findButtonByText(container, 'Save Changes');
    await act(async () => {
      saveBtn.click();
    });
    await waitFor(() => toasts.includes('KING PLAY settings saved successfully'));

    const savedCfg = await db.collection('king_play_settings').doc('config').get();
    assert.equal(savedCfg.data()?.hintDailyLimit, 6);
  });

  it('2. Security Alerts tab: paginates (>50 docs), filters by CRITICAL + active, refreshes, and acknowledges an alert', async () => {
    await act(async () => {
      findButtonByText(container, 'Security Alerts').click();
    });
    await waitFor(() => container.textContent?.includes('Critical signature breach #2'));

    assert.ok(container.textContent?.includes('Security Alert Inbox'));

    // First page has 50 items out of 55 -> Load Older Alerts must be visible
    const loadMoreBtn = findButtonByText(container, 'Load Older Alerts');
    await act(async () => {
      loadMoreBtn.click();
    });
    await waitFor(() => Boolean(container.textContent?.includes('Historical info alert 0')));

    // After loading remaining 5 older alerts, pagination finishes
    assert.equal(container.textContent?.includes('Load Older Alerts'), false);

    // Filter by CRITICAL + active
    await act(async () => {
      findButtonByText(container, 'CRITICAL').click();
    });
    await waitFor(() => !container.textContent?.includes('Historical info alert 0'));
    await act(async () => {
      findButtonByText(container, 'active').click();
    });
    await waitFor(() => !container.textContent?.includes('Quota burst detected for alice'));

    assert.ok(container.textContent?.includes('Critical signature breach #2'));

    // Click Acknowledge on the newest active CRITICAL alert (kpa_ui_crit_2)
    const ackBtn = findButtonByText(container, 'Acknowledge');
    await act(async () => {
      ackBtn.click();
    });
    await waitFor(() => toasts.includes('Security alert acknowledged'));

    const updatedCrit2 = await db.collection('king_play_security_alerts').doc('kpa_ui_crit_2').get();
    assert.equal(updatedCrit2.data()?.status, 'acknowledged');
    assert.equal(updatedCrit2.data()?.acknowledgedBy, SUPER_ADMIN_EMAIL);

    // Switch status filter back to "all" and refresh -> shows Acknowledged state on kpa_ui_crit_2
    await act(async () => {
      findButtonByText(container, 'all').click();
    });
    await waitFor(() => Boolean(container.textContent?.includes(SUPER_ADMIN_EMAIL)));
    await act(async () => {
      findButtonByText(container, 'Refresh Alerts').click();
    });
    await waitFor(() => Boolean(container.textContent?.includes('Acknowledged') && !findButtonByText(container, 'Refresh Alerts').disabled));
    assert.ok(container.textContent?.includes(SUPER_ADMIN_EMAIL));
  });

  it('3. Emergency Kill Switch UI modal engages and deactivates kill switch with backend persistence', async () => {
    await act(async () => {
      findButtonByText(container, 'Emergency Kill Switch').click();
    });
    await waitFor(() => container.textContent?.includes('Engage Emergency Kill Switch?'));

    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    assert.ok(textarea);

    const nativeTextareaSetter = Object.getOwnPropertyDescriptor(
      dom.window.HTMLTextAreaElement.prototype,
      'value'
    )!.set!;
    await act(async () => {
      nativeTextareaSetter.call(textarea, 'Interactive DOM kill-switch drill');
      textarea.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    });
    await flushUi();

    await act(async () => {
      findButtonByText(container, 'Confirm Emergency Kill').click();
    });
    await waitFor(() => container.textContent?.includes('MASTER KILL SWITCH ENGAGED'));

    assert.ok(container.textContent?.includes('Kill Switch Active'));
    let cfgSnap = await db.collection('king_play_settings').doc('config').get();
    assert.equal(cfgSnap.data()?.killSwitchActive, true);
    const ksAudits = Array.from(db.getCol('king_play_audit_logs').values());
    assert.ok(
      ksAudits.some((a) => a.eventType === 'kill_switch_activated' && a.reason === 'Interactive DOM kill-switch drill')
    );

    // Deactivate kill switch via UI modal
    await act(async () => {
      findButtonByText(container, 'Manage Kill Switch').click();
    });
    await waitFor(() => container.textContent?.includes('Deactivate Kill Switch?'));

    await act(async () => {
      findButtonByText(container, 'Deactivate Kill Switch').click();
    });
    await waitFor(() => !container.textContent?.includes('MASTER KILL SWITCH ENGAGED'));

    cfgSnap = await db.collection('king_play_settings').doc('config').get();
    assert.equal(cfgSnap.data()?.killSwitchActive, false);
  });

  it('4. Allowed Practice Games UI normalizes mixed-case catalog IDs, filters forbidden coin games, and persists canonical lowercase', async () => {
    await act(async () => {
      findButtonByText(container, 'Practice Allowlist').click();
    });
    await waitFor(() => container.textContent?.includes('Select from Published Catalog'));

    const selectEl = container.querySelector('select') as HTMLSelectElement;
    assert.ok(selectEl, 'Expected catalog select element');
    const optionValues = Array.from(selectEl.options).map((o) => o.value);
    assert.equal(optionValues.includes('SPIN'), false, 'Forbidden uppercase SPIN game must be excluded from catalog picker');
    assert.equal(optionValues.includes('AbCdEfGh1234567890Xy'), true);

    const nativeSelectSetter = Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value')!.set!;
    await act(async () => {
      nativeSelectSetter.call(selectEl, 'AbCdEfGh1234567890Xy');
      selectEl.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    });
    await waitFor(() => container.textContent?.includes('abcdefgh1234567890xy'));

    // Duplicate detection is case-insensitive
    const customInput = container.querySelector('input[placeholder*="runner-3d"]') as HTMLInputElement;
    assert.ok(customInput);
    const nativeInputSetter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      nativeInputSetter.call(customInput, 'ABCDEFGH1234567890XY');
      customInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    });
    await act(async () => {
      findButtonByText(container, 'Add').click();
    });
    await waitFor(() => container.textContent?.includes('is already allowlisted'));

    await act(async () => {
      findButtonByText(container, 'Save Changes').click();
    });
    await waitFor(() => toasts.filter((t) => t === 'KING PLAY settings saved successfully').length >= 2);

    const cfgSnap = await db.collection('king_play_settings').doc('config').get();
    assert.deepEqual(cfgSnap.data()?.allowedPracticeGameIds, ['abcdefgh1234567890xy']);
  });

  it('5. SSV & Audit Logs tabs support independent cursor pagination, Load More, error/retry, and duplicate prevention', async () => {
    // Part A: SSV Events tab independent cursor pagination (>50 rows)
    await act(async () => {
      findButtonByText(container, 'SSV Events').click();
    });
    await waitFor(() => Boolean(container.textContent?.includes('tx_ui_054')));
    assert.equal(container.textContent?.includes('tx_ui_000'), false, 'Oldest row must not appear before Load More');

    const loadMoreSsvBtn = findButtonByText(container, 'Load Older SSV Events');
    await act(async () => {
      loadMoreSsvBtn.click();
    });
    await waitFor(() => Boolean(container.textContent?.includes('tx_ui_000')));
    assert.equal(container.textContent?.includes('Load Older SSV Events'), false, 'Button hides when SSV cursor exhausted');

    const ssvRows = container.querySelectorAll('tbody tr');
    assert.equal(ssvRows.length, 55, 'All 55 SSV events loaded with zero duplicates or skips');

    // Part B: Error + Retry state on SSV logs tab
    const currentFetch = globalThis.fetch;
    globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (urlStr.includes('/api/king-play/admin/logs')) {
        return Promise.resolve(
          new Response(JSON.stringify({ ok: false, error: { message: 'Temporary SSV logs failure' } }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }
      return currentFetch(input, init);
    };
    await act(async () => {
      findButtonByText(container, 'Refresh Events').click();
    });
    await waitFor(() => Boolean(container.textContent?.includes('Temporary SSV logs failure') && container.textContent?.includes('Retry')));
    globalThis.fetch = currentFetch;
    await act(async () => {
      findButtonByText(container, 'Retry').click();
    });
    await waitFor(() => Boolean(!container.textContent?.includes('Temporary SSV logs failure') && container.textContent?.includes('tx_ui_054')));

    // Part C: Admin Audit History independent cursor pagination (>50 rows)
    await act(async () => {
      findButtonByText(container, 'Admin Audit History').click();
    });
    await waitFor(() => Boolean(container.textContent?.includes('Seeded audit entry #54')));
    assert.equal(container.textContent?.includes('Seeded audit entry #0'), false);

    const loadMoreAuditBtn = findButtonByText(container, 'Load Older Audit Logs');
    await act(async () => {
      loadMoreAuditBtn.click();
    });
    await waitFor(() => Boolean(container.textContent?.includes('Seeded audit entry #0')));
    assert.equal(container.textContent?.includes('Load Older Audit Logs'), false);

    // Part D: Refreshing Audit Logs does NOT clear SSV state & vice versa (requests stay isolated by type)
    const loggedUrls: string[] = [];
    const spyBaseFetch = globalThis.fetch;
    globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (urlStr.includes('/api/king-play/admin/logs')) loggedUrls.push(urlStr);
      return spyBaseFetch(input, init);
    };
    await act(async () => {
      findButtonByText(container, 'Refresh Audit Logs').click();
    });
    await waitFor(() => loggedUrls.some((u) => u.includes('type=audit')));
    assert.equal(loggedUrls.some((u) => u.includes('type=ssv')), false, 'Audit refresh must NOT fetch or reset SSV events');
    assert.ok(container.textContent?.includes('Seeded audit entry #54'));

    // Also verify independent Audit error/retry banner
    loggedUrls.length = 0;
    globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (urlStr.includes('/api/king-play/admin/logs')) {
        return Promise.resolve(
          new Response(JSON.stringify({ ok: false, error: { message: 'Temporary Audit logs failure' } }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }
      return spyBaseFetch(input, init);
    };
    await act(async () => {
      findButtonByText(container, 'Refresh Audit Logs').click();
    });
    await waitFor(() => Boolean(container.textContent?.includes('Temporary Audit logs failure') && container.textContent?.includes('Retry')));
    globalThis.fetch = spyBaseFetch;
    await act(async () => {
      findButtonByText(container, 'Retry').click();
    });
    await waitFor(() => Boolean(!container.textContent?.includes('Temporary Audit logs failure') && container.textContent?.includes('Seeded audit entry #54')));
  });
});
