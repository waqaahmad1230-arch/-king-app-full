import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { after, before, beforeEach, describe, it } from 'node:test';
import { initializeApp, deleteApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';

const TEST_PROJECT_ID = 'demo-king-rules-test';
const EMULATOR_HOST = '127.0.0.1';
const EMULATOR_PORT = 8088;
const SUPER_ADMIN_EMAIL = 'waqaahmad1230@gmail.com';

const KING_PLAY_COLLECTIONS = [
  'king_play_settings',
  'king_play_practice_sessions',
  'king_play_ad_intents',
  'king_play_ssv_events',
  'king_play_user_limits',
  'king_play_benefits',
  'king_play_audit_logs',
  'king_play_security_alerts',
  'king_play_rate_limits',
] as const;

describe('KING PLAY Firestore Security Rules (Isolated Emulator Suite)', () => {
  let testEnv: RulesTestEnvironment;
  let adminApp: App;
  let adminDb: Firestore;

  before(async () => {
    process.env.FIRESTORE_EMULATOR_HOST = `${EMULATOR_HOST}:${EMULATOR_PORT}`;
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: TEST_PROJECT_ID,
      firestore: {
        host: EMULATOR_HOST,
        port: EMULATOR_PORT,
        rules,
      },
    });
    adminApp = initializeApp({ projectId: TEST_PROJECT_ID }, 'king-play-rules-test-admin');
    adminDb = getFirestore(adminApp);
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  after(async () => {
    await deleteApp(adminApp);
    await testEnv.cleanup();
  });

  it('Denies all direct client reads and writes (unauthenticated, regular user, and Super Admin client SDK) across all KING PLAY collections and nested subcollections', async () => {
    for (const col of KING_PLAY_COLLECTIONS) {
      await adminDb.collection(col).doc('doc_1').set({ id: 'doc_1', uid: 'alice_uid_123' });
      await adminDb.collection(col).doc('doc_1').collection('nested_events').doc('sub_1').set({
        id: 'sub_1',
        uid: 'alice_uid_123',
      });
    }
    // Also seed a hypothetical unenumerated king_play_* collection to verify catch-all exclusion
    await adminDb.collection('king_play_future_extension').doc('doc_1').set({ id: 'doc_1' });

    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const userDb = testEnv
      .authenticatedContext('alice_uid_123', { email: 'alice@example.com', email_verified: true })
      .firestore();
    const superAdminClientDb = testEnv
      .authenticatedContext('super_admin_uid', { email: SUPER_ADMIN_EMAIL, email_verified: true })
      .firestore();

    for (const clientDb of [unauthDb, userDb, superAdminClientDb]) {
      for (const col of [...KING_PLAY_COLLECTIONS, 'king_play_future_extension'] as const) {
        // Root document & collection reads/writes
        await assertFails(clientDb.collection(col).doc('doc_1').get());
        await assertFails(clientDb.collection(col).limit(5).get());
        await assertFails(clientDb.collection(col).doc('forged_doc').set({ tampered: true }));
        await assertFails(clientDb.collection(col).doc('doc_1').update({ tampered: true }));
        await assertFails(clientDb.collection(col).doc('doc_1').delete());

        // Nested subcollection reads/writes
        await assertFails(clientDb.collection(col).doc('doc_1').collection('nested_events').doc('sub_1').get());
        await assertFails(clientDb.collection(col).doc('doc_1').collection('nested_events').doc('forged_sub').set({ tampered: true }));
        await assertFails(clientDb.collection(col).doc('doc_1').collection('nested_events').doc('sub_1').update({ tampered: true }));
        await assertFails(clientDb.collection(col).doc('doc_1').collection('nested_events').doc('sub_1').delete());
      }
    }

    // Backend Admin SDK remains authoritative
    const adminSnap = await adminDb.collection('king_play_settings').doc('doc_1').get();
    const adminSessionSnap = await adminDb.collection('king_play_practice_sessions').doc('doc_1').get();
    assert.equal(adminSnap.exists, true);
    assert.equal(adminSessionSnap.exists, true);
  });

  it('Preserves Super Admin fallback access on unrelated non-KING-PLAY collections while blocking regular/unauth users', async () => {
    await adminDb.collection('admin_fallback_probe').doc('doc_1').set({ label: 'ok' });

    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const userDb = testEnv
      .authenticatedContext('alice_uid_123', { email: 'alice@example.com', email_verified: true })
      .firestore();
    const superAdminClientDb = testEnv
      .authenticatedContext('super_admin_uid', { email: SUPER_ADMIN_EMAIL, email_verified: true })
      .firestore();

    await assertFails(unauthDb.collection('admin_fallback_probe').doc('doc_1').get());
    await assertFails(userDb.collection('admin_fallback_probe').doc('doc_1').get());
    await assertFails(userDb.collection('admin_fallback_probe').doc('doc_2').set({ label: 'nope' }));

    await assertSucceeds(superAdminClientDb.collection('admin_fallback_probe').doc('doc_1').get());
    await assertSucceeds(superAdminClientDb.collection('admin_fallback_probe').doc('doc_2').set({ label: 'allowed' }));
  });
});
