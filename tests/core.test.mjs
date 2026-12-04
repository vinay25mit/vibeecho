import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import {
  appendEphemeralRoomMessage,
  clearMemoryStorageForTests,
  createPrivateRoom,
  deleteEphemeralRoomMessage,
  enterAsGuest,
  exportDatabaseJson,
  importDatabaseJson,
  joinRoomByCode,
  listModLogs,
  listReports,
  loginWithEmail,
  postRoomMessage,
  registerAccount,
  resolveReport,
  setUserRole,
  submitReport,
  toggleEphemeralReaction,
  updateRoomModeration,
  updateSettings,
} from '../src/services/dataStore.js';
import { moderateMessage } from '../src/services/moderationEngine.js';
import { computeVibeMatchScore, scoreMatchCompatibility } from '../src/services/realtimeAdapter.js';

beforeEach(() => {
  clearMemoryStorageForTests();
});

test('moderationEngine blocks restricted keywords, external URLs, phone numbers, and spam bursts', () => {
  const rules = {
    enabled: true,
    blockLinks: true,
    blockPhoneNumbers: true,
    spamMaxMessages: 3,
    spamWindowSeconds: 10,
    blockedWords: ['scamword'],
  };

  assert.equal(moderateMessage('Hello friend, kaise ho?', rules, []).allowed, true);
  assert.equal(moderateMessage('Check https://spam-site.com now', rules, []).allowed, false);
  assert.equal(moderateMessage('Ping me on 9876543210', rules, []).allowed, false);
  assert.equal(moderateMessage('This has scamword inside', rules, []).allowed, false);

  const now = Date.now();
  const floodCheck = moderateMessage('4th message fast', rules, [now - 1000, now - 500, now - 100], now);
  assert.equal(floodCheck.allowed, false);
  assert.deepEqual(floodCheck.flags, ['spam_rate']);
});

test('auth, 18+ guest VE-code generation, and strict admin/mod RBAC work accurately', () => {
  assert.throws(() => enterAsGuest({ name: 'Minor', verified18Plus: false }), /18\+/);

  const guest = enterAsGuest({ name: 'DelhiNight', verified18Plus: true, ageBracket: '18–24', vibe: 'Deep Talk' });
  assert.match(guest.code, /^VE-\d{4}$/);
  assert.equal(guest.role, 'user');
  assert.equal(guest.ageBracket, '18–24');

  const member = registerAccount({ name: 'Priya', email: 'priya@example.com', password: 'Password123', verified18Plus: true });
  assert.equal(member.role, 'user');

  // Non-admin/non-mod must NEVER be allowed to change roles, list reports, or change settings
  assert.throws(() => setUserRole(guest.id, 'admin', member.id), /Permission denied/);
  assert.throws(() => listReports(member.id), /Permission denied/);
  assert.throws(() => updateSettings({ allowGuestEntry: false }, member.id), /Permission denied/);

  // Moderator can list/resolve reports and edit autoMod, but cannot promote users to admin
  const mod = loginWithEmail({ email: 'mod@vibeecho.app', password: 'Mod@123' });
  assert.equal(mod.role, 'moderator');
  assert.throws(() => setUserRole(member.id, 'moderator', mod.id), /Permission denied/);

  // Admin can promote member -> moderator and toggle global platform settings
  const admin = loginWithEmail({ email: 'admin@vibeecho.app', password: 'Admin@123' });
  const promoted = setUserRole(member.id, 'moderator', admin.id);
  assert.equal(promoted.role, 'moderator');
});

test('private 6-digit rooms, room locks, reporting, sanctions, and JSON DB backup round-trip work', () => {
  const user1 = enterAsGuest({ name: 'Alice', verified18Plus: true });
  const privRoom = createPrivateRoom({ name: 'Study Buddies' }, user1.id);
  assert.match(privRoom.code, /^\d{6}$/);
  const joined = joinRoomByCode(privRoom.code);
  assert.equal(joined.id, privRoom.id);

  const user2 = registerAccount({ name: 'BadActor', email: 'bad@example.com', password: 'Password123', verified18Plus: true });
  const msg = postRoomMessage(privRoom.id, 'Hey everyone!', [], user2.id);
  assert.equal(msg.senderCode, user2.code);

  const rep = submitReport({
    reportedUserId: user2.id,
    reportedUserCode: user2.code,
    reportedUserName: user2.name,
    roomId: privRoom.id,
    reason: 'Spam',
    transcript: [msg],
  }, user1.id);
  assert.equal(rep.status, 'pending');

  const mod = loginWithEmail({ email: 'mod@vibeecho.app', password: 'Mod@123' });
  const resolved = resolveReport(rep.id, 'mute15', 'Muted for 15 minutes', mod.id);
  assert.equal(resolved.status, 'resolved');
  assert.throws(() => postRoomMessage(privRoom.id, 'Trying while muted', [], user2.id), /muted/i);

  updateRoomModeration(privRoom.id, { locked: true }, mod.id);
  assert.throws(() => postRoomMessage(privRoom.id, 'Locked check', [], user1.id), /locked/i);

  const logs = listModLogs(mod.id);
  assert.ok(logs.some((l) => l.action === 'REPORT_MUTE15'));
  assert.ok(logs.some((l) => l.action === 'LOCK_ROOM'));

  const admin = loginWithEmail({ email: 'admin@vibeecho.app', password: 'Admin@123' });
  const backupJson = exportDatabaseJson(admin.id);
  clearMemoryStorageForTests();
  importDatabaseJson(backupJson, admin.id);
  assert.equal(joinRoomByCode(privRoom.code).name, 'Study Buddies');
});

test('Knot.chat matching filters, Vibe Match compatibility score, and zero-DB ephemeral room reactions work', () => {
  const me = { language: 'Hindi / Hinglish', ageBracket: '18–24', vibe: 'Deep Talk', region: 'North India', interests: ['Music', 'Hindi'] };
  const exactPeer = { language: 'Hindi / Hinglish', ageBracket: '18–24', vibe: 'Deep Talk', region: 'North India', interests: ['Music', 'Cricket'] };
  const mismatchPeer = { language: 'English', ageBracket: '35+', vibe: 'Fun & Games', region: 'South India', interests: ['Gaming'] };

  const resExact = scoreMatchCompatibility(me, exactPeer);
  assert.equal(resExact.compatible, true);
  assert.deepEqual(resExact.sharedTags, ['Music']);
  assert.ok(resExact.score > 30);

  const resMismatchStrict = scoreMatchCompatibility(me, mismatchPeer);
  assert.equal(resMismatchStrict.compatible, false);

  const resMismatchRelaxed = scoreMatchCompatibility(me, mismatchPeer, { relaxFilters: true });
  assert.equal(resMismatchRelaxed.compatible, true);

  const vibe = computeVibeMatchScore({ vm1: 'A', vm2: 'B', vm3: 'A', vm4: 'A' }, { vm1: 'A', vm2: 'A', vm3: 'A', vm4: 'A' });
  assert.equal(vibe.compared, 4);
  assert.equal(vibe.matched, 3);
  assert.equal(vibe.percent, 75);

  const roomId = 'room-ephemeral-test';
  const eMsg = { id: 'em-1', senderCode: 'VE-1111', senderName: 'Guest1', text: 'Zero DB test', kind: 'text', reactions: {} };
  let list = appendEphemeralRoomMessage(roomId, eMsg);
  assert.equal(list.length, 1);

  list = toggleEphemeralReaction(roomId, 'em-1', '❤️', 'VE-2222');
  assert.deepEqual(list[0].reactions['❤️'], ['VE-2222']);

  list = toggleEphemeralReaction(roomId, 'em-1', '❤️', 'VE-2222');
  assert.equal(list[0].reactions['❤️'], undefined);

  list = deleteEphemeralRoomMessage(roomId, 'em-1');
  assert.equal(list.length, 0);
});
