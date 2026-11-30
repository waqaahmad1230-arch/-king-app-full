import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('Phase 17.5D Super Admin Panel Safety & UX Hardening', () => {
  it('FIX 1: AdminAiModelManagerSection syncs dashboard state on every successful mutation and not on error paths', () => {
    const aiSrc = readSrc('src/components/AdminAiModelManagerSection.tsx');

    // syncAiState helper updates local aiState and calls onStateSync
    assert.match(
      aiSrc,
      /const syncAiState = useCallback\(\s*\(nextState: AdminAiManagerState\) => \{\s*setAiState\(nextState\);\s*onStateSync\?\.\(nextState\);/s
    );

    // Expect syncAiState to be called across load + all Gemini & fal.ai mutation/test handlers
    const syncCalls = aiSrc.match(/syncAiState\(/g) || [];
    assert.ok(
      syncCalls.length >= 16,
      `Expected >= 16 syncAiState calls across AI handlers, found ${syncCalls.length}`
    );

    const requiredHandlers = [
      'loadState',
      'handleToggleModel',
      'handleSetPrimaryModel',
      'handleToggleFallbackFlag',
      'handleAddKey',
      'handleToggleKeyEnabled',
      'handleResetKeyHealth',
      'handleSaveKeyEdit',
      'handleConfirmDeleteKey',
      'handleTestKey',
      'handleUpdateFalConfigPatch',
      'handleAddFalKey',
      'handleToggleFalKeyEnabled',
      'handleResetFalKeyHealth',
      'handleSaveFalKeyEdit',
      'handleTestFalKey',
    ];
    for (const handler of requiredHandlers) {
      assert.ok(aiSrc.includes(handler), `Missing handler ${handler}`);
    }
  });

  it('FIX 2: SecretAdminPanel loads real user_uploaded_games count independently without fake 0 or duplicate listener', () => {
    const panelSrc = readSrc('src/components/SecretAdminPanel.tsx');

    assert.match(panelSrc, /import\s*\{[^}]*getCountFromServer[^}]*\}\s*from\s*'firebase\/firestore'/);
    assert.match(panelSrc, /useState<number \| null>\(null\)/);
    assert.match(panelSrc, /getCountFromServer\(collection\(db,\s*'user_uploaded_games'\)\)/);
    assert.match(panelSrc, /User Submissions \(\{userUploadCount === null \? '\.\.\.' : userUploadCount\}\)/);
    // SecretAdminPanel must NOT create a second onSnapshot on user_uploaded_games
    assert.doesNotMatch(panelSrc, /onSnapshot\(\s*[^)]*user_uploaded_games/);
  });

  it('FIX 3: Unsaved Reward Settings protection provides 3-choice dialog, sub-tab preservation, and beforeunload guard', () => {
    const panelSrc = readSrc('src/components/SecretAdminPanel.tsx');
    const shopAdminSrc = readSrc('src/components/KingShopAdminSection.tsx');

    // Dirty state tracking + refs + action handle
    assert.match(shopAdminSrc, /export function hasUnsavedRewardSettingsChanges\(/);
    assert.match(shopAdminSrc, /export interface KingShopSettingsActionsHandle/);
    assert.match(shopAdminSrc, /onDirtyChange\?\.\(isSettingsDirty\)/);
    assert.match(shopAdminSrc, /onDirtyChange\?\.\(false\)/);

    // Guarded navigation & panel exit + beforeunload
    assert.match(panelSrc, /activeSection === 'rewards' && hasUnsavedRewardsChanges/);
    assert.match(panelSrc, /window\.addEventListener\('beforeunload',\s*handleBeforeUnload\)/);
    assert.match(panelSrc, /onClick=\{requestClosePanel\}/);
    assert.ok(panelSrc.includes('Save &amp; Leave') || panelSrc.includes('Save & Leave'));
    assert.ok(panelSrc.includes('Discard Changes'));
    assert.ok(panelSrc.includes('Stay Here'));
    // Save & Leave awaits save result and keeps edits if saveSettings() returns false
    assert.match(
      panelSrc,
      /const ok = rewardsActionsRef\.current\s*\?\s*await rewardsActionsRef\.current\.saveSettings\(\)\s*:\s*false;/
    );
    assert.match(panelSrc, /if \(ok\) \{[\s\S]*completePendingRewardsLeave\(target\);[\s\S]*\} else \{/);
  });

  it('FIX 4: Destructive deletions require explicit confirmation dialogs without exposing secrets', () => {
    const panelSrc = readSrc('src/components/SecretAdminPanel.tsx');
    const aiSrc = readSrc('src/components/AdminAiModelManagerSection.tsx');
    const uploadsSrc = readSrc('src/components/UserGameUploadsComponent.tsx');

    // No unconfirmed direct deletes in SecretAdminPanel photo/video/game buttons
    assert.doesNotMatch(panelSrc, /onClick=\{async \(\) => \{\s*await deleteFeedItem/);
    assert.doesNotMatch(panelSrc, /onClick=\{\(\) => void handleDeleteGame/);
    assert.match(panelSrc, /setPendingDeleteContent\(\{\s*type:\s*'photo'/);
    assert.match(panelSrc, /setPendingDeleteContent\(\{\s*type:\s*'video'/);
    assert.match(panelSrc, /setPendingDeleteContent\(\{\s*type:\s*'game'/);
    assert.match(panelSrc, /id="admin-delete-confirm-title"/);
    assert.match(panelSrc, /disabled=\{deletingContentBusy\}/);

    // User game submission delete confirmation
    assert.match(uploadsSrc, /setPendingDeleteSubmission\(\{/);
    assert.match(uploadsSrc, /id="user-submission-delete-confirm-title"/);
    assert.match(uploadsSrc, /disabled=\{isDeletingSubmission\}/);

    // AI key delete confirmations (never display raw key value)
    assert.match(aiSrc, /setPendingDeleteKey\(\{\s*kind:\s*'gemini',\s*item:\s*k\s*\}/);
    assert.match(aiSrc, /setPendingDeleteKey\(\{\s*kind:\s*'fal',\s*item:\s*fk\s*\}/);
    assert.match(aiSrc, /id="ai-key-delete-confirm-title"/);
    assert.match(aiSrc, /pendingDeleteKey\.item\.maskedKey/);
    assert.doesNotMatch(aiSrc, /pendingDeleteKey\.item\.apiKey/);
    assert.doesNotMatch(aiSrc, /pendingDeleteKey\.item\.secret/);
  });

  it('FIX 5: Reward validation bounds in KingShopAdminSection match server/kingShopBackend.ts 1:1', () => {
    const shopAdminSrc = readSrc('src/components/KingShopAdminSection.tsx');
    const backendSrc = readSrc('server/kingShopBackend.ts');

    // Check backend limits from server/kingShopBackend.ts (clampInt(value, fallback, min, max))
    assert.match(backendSrc, /base\.streakConfig\.graceDays = clampInt\(raw\.streakConfig\.graceDays,\s*base\.streakConfig\.graceDays,\s*0,\s*3\)/);
    assert.match(backendSrc, /base\.economyConfig\.globalDailyEarnCap = clampInt\(\s*raw\.economyConfig\.globalDailyEarnCap,\s*base\.economyConfig\.globalDailyEarnCap,\s*25,\s*5000\s*\)/);
    assert.match(backendSrc, /base\.economyConfig\.sourceDailyCaps\.checkin = clampInt\(\s*sc\.checkin,\s*base\.economyConfig\.sourceDailyCaps\.checkin,\s*10,\s*2000\s*\)/);
    assert.match(backendSrc, /base\.economyConfig\.sourceDailyCaps\.game = clampInt\(\s*sc\.game,\s*base\.economyConfig\.sourceDailyCaps\.game,\s*10,\s*2000\s*\)/);
    assert.match(backendSrc, /base\.economyConfig\.sourceDailyCaps\.mission = clampInt\(\s*sc\.mission,\s*base\.economyConfig\.sourceDailyCaps\.mission,\s*10,\s*2000\s*\)/);
    assert.match(backendSrc, /base\.economyConfig\.sourceDailyCaps\.achievement = clampInt\(\s*sc\.achievement,\s*base\.economyConfig\.sourceDailyCaps\.achievement,\s*10,\s*3000\s*\)/);
    assert.match(backendSrc, /\.slice\(0,\s*140\)/);

    // Check matching REWARD_VALIDATION_LIMITS and input bounds in KingShopAdminSection.tsx
    assert.match(shopAdminSrc, /graceDays:\s*\{\s*min:\s*0,\s*max:\s*3\s*\}/);
    assert.match(shopAdminSrc, /globalDailyEarnCap:\s*\{\s*min:\s*25,\s*max:\s*5000\s*\}/);
    assert.match(shopAdminSrc, /checkin:\s*\{\s*min:\s*10,\s*max:\s*2000\s*\}/);
    assert.match(shopAdminSrc, /game:\s*\{\s*min:\s*10,\s*max:\s*2000\s*\}/);
    assert.match(shopAdminSrc, /mission:\s*\{\s*min:\s*10,\s*max:\s*2000\s*\}/);
    assert.match(shopAdminSrc, /achievement:\s*\{\s*min:\s*10,\s*max:\s*3000\s*\}/);
    assert.match(shopAdminSrc, /descriptionMaxLength:\s*140/);
    assert.ok(
      (shopAdminSrc.match(/maxLength=\{REWARD_VALIDATION_LIMITS\.descriptionMaxLength\}/g) || []).length === 2,
      'Expected maxLength={REWARD_VALIDATION_LIMITS.descriptionMaxLength} on both mission and achievement desc inputs'
    );
  });

  it('FIX 6: Secret PIN modal clears secretCodeInput and secretError on open, cancel, backdrop close, and unlock', () => {
    const appSrc = readSrc('src/App.tsx');

    assert.match(
      appSrc,
      /const openSecretCodeModal = \(\) => \{\s*setSecretCodeInput\(''\);\s*setSecretError\(''\);\s*setIsSecretCodeModalOpen\(true\);\s*\};/
    );
    assert.match(
      appSrc,
      /const closeSecretCodeModal = \(\) => \{\s*setIsSecretCodeModalOpen\(false\);\s*setSecretCodeInput\(''\);\s*setSecretError\(''\);\s*\};/
    );

    const openCalls = appSrc.match(/openSecretCodeModal/g) || [];
    assert.ok(openCalls.length >= 4, 'All 3 entry triggers plus helper should use openSecretCodeModal');
    assert.match(appSrc, /onClick=\{closeSecretCodeModal\}/);
    assert.match(appSrc, /handleUnlockSecretAdmin[\s\S]*?closeSecretCodeModal\(\);\s*setIsSecretAdminOpen\(true\);/);
  });

  it('FIX 7: UserGameUploadsComponent uses responsive mobile cards without horizontal scroll on small viewports', () => {
    const uploadsSrc = readSrc('src/components/UserGameUploadsComponent.tsx');

    assert.match(uploadsSrc, /className="md:hidden space-y-2\.5"/);
    assert.match(uploadsSrc, /className="hidden md:block overflow-x-auto"/);
    assert.doesNotMatch(uploadsSrc, /<div className="overflow-x-auto">\s*<table/);
  });
});
