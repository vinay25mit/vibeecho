import { buildInitialDatabase, hashPasswordSync } from '../data/seedData.js';
import { moderateMessage } from './moderationEngine.js';

const STORAGE_KEY = 'vibeecho_db_v1';
const SESSION_KEY = 'vibeecho_session_v1';

let memoryStorage = {};
let ephemeralMessagesByRoom = {};

function getStorageBackend() {
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return {
    getItem(k) { return Object.prototype.hasOwnProperty.call(memoryStorage, k) ? memoryStorage[k] : null; },
    setItem(k, v) { memoryStorage[k] = String(v); },
    removeItem(k) { delete memoryStorage[k]; },
  };
}

function makeId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function generateVeCode(existingUsers = []) {
  const used = new Set(existingUsers.map((u) => u.code));
  for (let i = 0; i < 40; i += 1) {
    const code = `VE-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!used.has(code)) return code;
  }
  return `VE-${Date.now().toString().slice(-4)}`;
}

export function loadDb() {
  const storage = getStorageBackend();
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) {
    const seeded = buildInitialDatabase();
    storage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.rooms)) {
      throw new Error('Invalid DB shape');
    }
    let migrated = false;
    const announcement = String(parsed.settings?.announcement || '').toLowerCase();
    if (announcement && /(100\s*%\s*free|anonymous guest chat|zero database|zero-db|free forever)/i.test(announcement)) {
      parsed.settings.announcement = '';
      migrated = true;
    }
    for (const user of parsed.users) {
      if (user.bio === 'Anonymous ephemeral guest on VibeEcho (Zero DB stored)') {
        user.bio = '';
        migrated = true;
      }
    }
    if (migrated) {
      storage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    const seeded = buildInitialDatabase();
    storage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

export function saveDb(db) {
  const storage = getStorageBackend();
  storage.setItem(STORAGE_KEY, JSON.stringify(db));
  return db;
}

export function clearMemoryStorageForTests() {
  memoryStorage = {};
  ephemeralMessagesByRoom = {};
}

export function isEphemeralOnly(db = null) {
  const activeDb = db || loadDb();
  return activeDb.settings?.zeroDatabaseMode !== false;
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash: _ignored, ...safe } = user;
  return safe;
}

function getActor(db, actorUserId) {
  const storage = getStorageBackend();
  const activeId = actorUserId || storage.getItem(SESSION_KEY);
  if (!activeId) return null;
  return db.users.find((u) => u.id === activeId) || null;
}

function assertStaff(actor, allowedRoles = ['moderator', 'admin']) {
  if (!actor || !allowedRoles.includes(actor.role)) {
    throw new Error(`Permission denied: requires ${allowedRoles.join(' or ')} role.`);
  }
}

function appendModLog(db, actor, action, targetLabel, notes = '') {
  db.modLogs = db.modLogs || [];
  db.modLogs.unshift({
    id: makeId('log'),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    targetLabel,
    notes,
    createdAt: new Date().toISOString(),
  });
  db.modLogs = db.modLogs.slice(0, 250);
}

/* ==================== AUTH & SESSION ==================== */
export function getCurrentUser() {
  const db = loadDb();
  const user = getActor(db);
  return sanitizeUser(user);
}

export function setCurrentSessionUserId(userId) {
  const storage = getStorageBackend();
  if (userId) storage.setItem(SESSION_KEY, userId);
  else storage.removeItem(SESSION_KEY);
}

export function enterAsGuest({
  name,
  verified18Plus,
  language = 'Hindi / Hinglish',
  interests = [],
  ageBracket = 'Any Age',
  vibe = 'Any Vibe',
  region = 'All India',
} = {}) {
  const db = loadDb();
  if (!db.settings.allowGuestEntry) {
    throw new Error('Guest entry is currently disabled by administrator.');
  }
  if (db.settings.require18Plus && !verified18Plus) {
    throw new Error('You must confirm you are 18+ to enter VibeEcho.');
  }
  const cleanName = String(name || '').trim().slice(0, 28) || `Guest_${Math.floor(100 + Math.random() * 900)}`;
  const now = new Date().toISOString();
  const guest = {
    id: makeId('guest'),
    code: generateVeCode(db.users),
    name: cleanName,
    email: '',
    passwordHash: '',
    role: 'user',
    isGuest: true,
    verified18Plus: true,
    language,
    ageBracket,
    vibe,
    region,
    interests: Array.isArray(interests) && interests.length ? interests.slice(0, 8) : ['Hindi', 'Music'],
    bio: '',
    banned: false,
    banReason: '',
    mutedUntil: null,
    warnings: 0,
    blockedIds: [],
    friends: [],
    createdAt: now,
    lastActiveAt: now,
  };
  db.users.push(guest);
  saveDb(db);
  setCurrentSessionUserId(guest.id);
  return sanitizeUser(guest);
}

export function loginWithEmail({ email, password }) {
  const db = loadDb();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const user = db.users.find((u) => !u.isGuest && u.email.toLowerCase() === cleanEmail);
  if (!user || user.passwordHash !== hashPasswordSync(password)) {
    throw new Error('Invalid email or password.');
  }
  if (user.banned) {
    throw new Error(`Account banned: ${user.banReason || 'Violated community safety rules.'}`);
  }
  user.lastActiveAt = new Date().toISOString();
  saveDb(db);
  setCurrentSessionUserId(user.id);
  return sanitizeUser(user);
}

export function registerAccount({ name, email, password, verified18Plus, language = 'Hindi / Hinglish', interests = [] }) {
  const db = loadDb();
  if (!db.settings.allowPublicRegistration) {
    throw new Error('New registrations are temporarily paused by administrator.');
  }
  if (db.settings.require18Plus && !verified18Plus) {
    throw new Error('You must confirm you are 18+ to register.');
  }
  const cleanName = String(name || '').trim().slice(0, 28);
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanName || !cleanEmail.includes('@') || String(password || '').length < 6) {
    throw new Error('Provide a nickname, valid email, and password (6+ characters).');
  }
  if (db.users.some((u) => u.email && u.email.toLowerCase() === cleanEmail)) {
    throw new Error('An account with this email already exists.');
  }

  const now = new Date().toISOString();
  const newUser = {
    id: makeId('user'),
    code: generateVeCode(db.users),
    name: cleanName,
    email: cleanEmail,
    passwordHash: hashPasswordSync(password),
    role: 'user',
    isGuest: false,
    verified18Plus: true,
    language,
    interests: Array.isArray(interests) && interests.length ? interests.slice(0, 8) : ['Hinglish', 'Music'],
    bio: 'New member on VibeEcho!',
    banned: false,
    banReason: '',
    mutedUntil: null,
    warnings: 0,
    blockedIds: [],
    friends: [],
    createdAt: now,
    lastActiveAt: now,
  };
  db.users.push(newUser);
  saveDb(db);
  setCurrentSessionUserId(newUser.id);
  return sanitizeUser(newUser);
}

export function upgradeGuestAccount({ email, password, name }, actorUserId = null) {
  const db = loadDb();
  const user = getActor(db, actorUserId);
  if (!user) throw new Error('Not signed in.');
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail.includes('@') || String(password || '').length < 6) {
    throw new Error('Provide a valid email and 6+ character password.');
  }
  if (db.users.some((u) => u.id !== user.id && u.email?.toLowerCase() === cleanEmail)) {
    throw new Error('Email is already taken.');
  }
  if (name && String(name).trim()) user.name = String(name).trim().slice(0, 28);
  user.email = cleanEmail;
  user.passwordHash = hashPasswordSync(password);
  user.isGuest = false;
  saveDb(db);
  return sanitizeUser(user);
}

export function logout() {
  setCurrentSessionUserId(null);
}

export function updateProfile(patch = {}, actorUserId = null) {
  const db = loadDb();
  const user = getActor(db, actorUserId);
  if (!user) throw new Error('Not signed in.');
  if (typeof patch.name === 'string' && patch.name.trim()) user.name = patch.name.trim().slice(0, 28);
  if (typeof patch.bio === 'string') user.bio = patch.bio.trim().slice(0, 160);
  if (typeof patch.language === 'string' && patch.language.trim()) user.language = patch.language.trim();
  if (Array.isArray(patch.interests)) user.interests = patch.interests.slice(0, 8);
  user.lastActiveAt = new Date().toISOString();
  saveDb(db);
  return sanitizeUser(user);
}

/* ==================== FRIENDS & BLOCKING ==================== */
export function addFriend(targetUser, actorUserId = null) {
  const db = loadDb();
  const user = getActor(db, actorUserId);
  if (!user) throw new Error('Not signed in.');
  if (!targetUser?.code || !targetUser?.name) throw new Error('Invalid friend details.');
  user.friends = user.friends || [];
  if (!user.friends.some((f) => f.code === targetUser.code)) {
    user.friends.unshift({
      id: targetUser.id || targetUser.code,
      code: targetUser.code,
      name: targetUser.name,
      addedAt: new Date().toISOString(),
    });
  }
  saveDb(db);
  return sanitizeUser(user);
}

export function removeFriend(code, actorUserId = null) {
  const db = loadDb();
  const user = getActor(db, actorUserId);
  if (!user) throw new Error('Not signed in.');
  user.friends = (user.friends || []).filter((f) => f.code !== code);
  saveDb(db);
  return sanitizeUser(user);
}

export function blockUser(targetCode, actorUserId = null) {
  const db = loadDb();
  const user = getActor(db, actorUserId);
  if (!user) throw new Error('Not signed in.');
  user.blockedIds = user.blockedIds || [];
  if (targetCode && !user.blockedIds.includes(targetCode)) {
    user.blockedIds.push(targetCode);
  }
  saveDb(db);
  return sanitizeUser(user);
}

export function unblockUser(targetCode, actorUserId = null) {
  const db = loadDb();
  const user = getActor(db, actorUserId);
  if (!user) throw new Error('Not signed in.');
  user.blockedIds = (user.blockedIds || []).filter((c) => c !== targetCode);
  saveDb(db);
  return sanitizeUser(user);
}

/* ==================== ROOMS & MESSAGES ==================== */
export function listRooms({ includePrivate = false } = {}) {
  const db = loadDb();
  return db.rooms.filter((r) => includePrivate || !r.isPrivate);
}

export function createPrivateRoom({ name = 'Private Lounge' } = {}, actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  if (!actor) throw new Error('Sign in to create a private room.');
  const usedCodes = new Set(db.rooms.map((r) => r.code).filter(Boolean));
  let code = String(Math.floor(100000 + Math.random() * 900000));
  while (usedCodes.has(code)) {
    code = String(Math.floor(100000 + Math.random() * 900000));
  }
  const room = {
    id: `priv-${code}`,
    name: String(name || '').trim().slice(0, 40) || `Private Room #${code}`,
    category: 'private',
    description: `Invite-only private room · Code ${code}`,
    language: actor.language || 'Hindi / Hinglish',
    code,
    isPrivate: true,
    locked: false,
    pinned: false,
    onlineHint: 1,
    ownerId: actor.id,
    createdAt: new Date().toISOString(),
  };
  db.rooms.push(room);
  db.messagesByRoom[room.id] = [
    {
      id: makeId('sys'),
      roomId: room.id,
      senderId: 'system',
      senderCode: 'SYSTEM',
      senderName: 'VibeEcho',
      senderRole: 'system',
      text: `Private room #${code} created by ${actor.name} (${actor.code}). Share this 6-digit code or invite link only with friends you trust.`,
      kind: 'system',
      createdAt: new Date().toISOString(),
    },
  ];
  saveDb(db);
  return room;
}

export function joinRoomByCode(codeInput) {
  const clean = String(codeInput || '').replace(/\D/g, '').slice(0, 6);
  if (clean.length !== 6) throw new Error('Enter a valid 6-digit room code.');
  const db = loadDb();
  let room = db.rooms.find((r) => r.code === clean);
  if (!room) {
    // Allow joining a room created on another tab even if shared link opened fresh DB
    room = {
      id: `priv-${clean}`,
      name: `Private Room #${clean}`,
      category: 'private',
      description: `Private invite room · Code ${clean}`,
      language: 'Hindi / Hinglish',
      code: clean,
      isPrivate: true,
      locked: false,
      pinned: false,
      onlineHint: 2,
      createdAt: new Date().toISOString(),
    };
    db.rooms.push(room);
    saveDb(db);
  }
  return room;
}

export function createPublicRoom({ name, category = 'fandom', description = '', language = 'Hindi / Hinglish' }, actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  if (!actor) throw new Error('Sign in required.');
  const cleanName = String(name || '').trim().slice(0, 44);
  if (!cleanName) throw new Error('Provide a room name.');
  const room = {
    id: makeId('room'),
    name: cleanName,
    category: ['city', 'language', 'fandom'].includes(category) ? category : 'fandom',
    description: String(description || '').trim().slice(0, 140) || 'Community hangout created on VibeEcho.',
    language,
    code: null,
    isPrivate: false,
    locked: false,
    pinned: false,
    onlineHint: 1,
    ownerId: actor.id,
    createdAt: new Date().toISOString(),
  };
  db.rooms.push(room);
  if (['admin', 'moderator'].includes(actor.role)) {
    appendModLog(db, actor, 'CREATE_ROOM', cleanName, `Category: ${room.category}`);
  }
  saveDb(db);
  return room;
}

export function getEphemeralRoomMessages(roomId) {
  if (!ephemeralMessagesByRoom[roomId]) {
    const db = loadDb();
    const seed = db.messagesByRoom[roomId] || [];
    ephemeralMessagesByRoom[roomId] = [...seed];
  }
  return ephemeralMessagesByRoom[roomId];
}

export function appendEphemeralRoomMessage(roomId, msg) {
  if (!roomId || !msg?.id) return [];
  const list = getEphemeralRoomMessages(roomId);
  if (!list.some((m) => m.id === msg.id)) {
    ephemeralMessagesByRoom[roomId] = [...list, msg].slice(-120);
  }
  return ephemeralMessagesByRoom[roomId];
}

export function deleteEphemeralRoomMessage(roomId, messageId) {
  const list = getEphemeralRoomMessages(roomId);
  ephemeralMessagesByRoom[roomId] = list.filter((m) => m.id !== messageId);
  return ephemeralMessagesByRoom[roomId];
}

export function toggleEphemeralReaction(roomId, messageId, emoji, userCode) {
  const list = getEphemeralRoomMessages(roomId);
  ephemeralMessagesByRoom[roomId] = list.map((m) => {
    if (m.id !== messageId) return m;
    const reactions = { ...(m.reactions || {}) };
    const existing = Array.isArray(reactions[emoji]) ? [...reactions[emoji]] : [];
    const idx = existing.indexOf(userCode);
    if (idx >= 0) existing.splice(idx, 1);
    else existing.push(userCode);
    if (existing.length) reactions[emoji] = existing;
    else delete reactions[emoji];
    return { ...m, reactions };
  });
  return ephemeralMessagesByRoom[roomId];
}

export function getRoomMessages(roomId) {
  const db = loadDb();
  if (isEphemeralOnly(db)) {
    return getEphemeralRoomMessages(roomId);
  }
  return db.messagesByRoom[roomId] || [];
}

export function postRoomMessage(roomId, text, recentTimestamps = [], actorUserId = null, extra = {}) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  if (!actor) throw new Error('Sign in first to send messages.');
  if (actor.banned) throw new Error('You are banned from chatting.');
  if (actor.mutedUntil && Date.parse(actor.mutedUntil) > Date.now()) {
    const minsLeft = Math.max(1, Math.ceil((Date.parse(actor.mutedUntil) - Date.now()) / 60000));
    throw new Error(`You are temporarily muted (${minsLeft} min remaining).`);
  }
  const room = db.rooms.find((r) => r.id === roomId);
  if (!room) throw new Error('Room not found.');
  if (room.locked && !['admin', 'moderator'].includes(actor.role)) {
    throw new Error('This room is locked by moderators.');
  }

  const kind = extra.kind || 'text';
  if (kind === 'text') {
    const modCheck = moderateMessage(text, db.settings.autoMod, recentTimestamps);
    if (!modCheck.allowed) {
      throw new Error(modCheck.reason);
    }
  }

  const msg = {
    id: makeId('msg'),
    roomId,
    senderId: actor.id,
    senderCode: actor.code,
    senderName: actor.name,
    senderRole: actor.role,
    text: String(text || '').trim(),
    kind,
    replyTo: extra.replyTo || null,
    sticker: extra.sticker || null,
    reactions: extra.reactions || {},
    createdAt: new Date().toISOString(),
  };

  if (extra.persist === false || isEphemeralOnly(db)) {
    appendEphemeralRoomMessage(roomId, msg);
    return msg;
  }

  db.messagesByRoom[roomId] = db.messagesByRoom[roomId] || [];
  db.messagesByRoom[roomId].push(msg);
  if (db.messagesByRoom[roomId].length > 200) {
    db.messagesByRoom[roomId] = db.messagesByRoom[roomId].slice(-200);
  }
  actor.lastActiveAt = msg.createdAt;
  saveDb(db);
  return msg;
}

/* ==================== MODERATION & REPORTS ==================== */
export function submitReport({ reportedUserId, reportedUserCode, reportedUserName, roomId = 'random-chat', reason, details = '', transcript = [] }, actorUserId = null) {
  const db = loadDb();
  const reporter = getActor(db, actorUserId);
  if (!reporter) throw new Error('Sign in to submit a report.');
  const report = {
    id: makeId('rep'),
    reportedUserId: reportedUserId || '',
    reportedUserCode: reportedUserCode || 'UNKNOWN',
    reportedUserName: reportedUserName || 'Anonymous User',
    reporterId: reporter.id,
    reporterCode: reporter.code,
    reporterName: reporter.name,
    roomId,
    reason: String(reason || 'Harassment / Inappropriate behavior').trim().slice(0, 120),
    details: String(details || '').trim().slice(0, 300),
    transcript: Array.isArray(transcript) ? transcript.slice(-10) : [],
    status: 'pending',
    resolution: null,
    resolvedBy: null,
    resolvedAt: null,
    createdAt: new Date().toISOString(),
  };
  db.reports.unshift(report);
  saveDb(db);
  return report;
}

export function listReports(actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['moderator', 'admin']);
  return db.reports;
}

export function resolveReport(reportId, action, notes = '', actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['moderator', 'admin']);
  const report = db.reports.find((r) => r.id === reportId);
  if (!report) throw new Error('Report not found.');

  const targetUser = db.users.find((u) => (report.reportedUserId && u.id === report.reportedUserId) || u.code === report.reportedUserCode);
  const nowIso = new Date().toISOString();

  if (targetUser && action !== 'dismiss') {
    if (action === 'warn') {
      targetUser.warnings = (targetUser.warnings || 0) + 1;
    } else if (action === 'mute15' || action === 'mute60' || action === 'mute1440') {
      const mins = action === 'mute15' ? 15 : action === 'mute60' ? 60 : 1440;
      targetUser.mutedUntil = new Date(Date.now() + mins * 60 * 1000).toISOString();
    } else if (action === 'ban') {
      targetUser.banned = true;
      targetUser.banReason = notes || report.reason;
    }
  }

  report.status = 'resolved';
  report.resolution = action;
  report.resolvedBy = `${actor.name} (${actor.role})`;
  report.resolvedAt = nowIso;
  appendModLog(db, actor, `REPORT_${String(action).toUpperCase()}`, `${report.reportedUserName} (${report.reportedUserCode})`, notes || report.reason);
  saveDb(db);
  return report;
}

export function deleteRoomMessage(roomId, messageId, actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['moderator', 'admin']);
  const list = db.messagesByRoom[roomId] || [];
  const target = list.find((m) => m.id === messageId);
  if (!target) return false;
  db.messagesByRoom[roomId] = list.filter((m) => m.id !== messageId);
  appendModLog(db, actor, 'DELETE_MESSAGE', `${target.senderName} in ${roomId}`, target.text.slice(0, 80));
  saveDb(db);
  return true;
}

export function postModeratorNotice(roomId, noticeText, actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['moderator', 'admin']);
  const clean = String(noticeText || '').trim();
  if (!clean) throw new Error('Enter notice text.');
  const msg = {
    id: makeId('modmsg'),
    roomId,
    senderId: actor.id,
    senderCode: actor.code,
    senderName: actor.name,
    senderRole: actor.role,
    text: clean,
    kind: 'mod-notice',
    createdAt: new Date().toISOString(),
  };
  db.messagesByRoom[roomId] = db.messagesByRoom[roomId] || [];
  db.messagesByRoom[roomId].push(msg);
  appendModLog(db, actor, 'MOD_NOTICE', roomId, clean.slice(0, 80));
  saveDb(db);
  return msg;
}

export function updateRoomModeration(roomId, patch = {}, actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['moderator', 'admin']);
  const room = db.rooms.find((r) => r.id === roomId);
  if (!room) throw new Error('Room not found.');
  if (typeof patch.locked === 'boolean') {
    room.locked = patch.locked;
    appendModLog(db, actor, patch.locked ? 'LOCK_ROOM' : 'UNLOCK_ROOM', room.name);
  }
  if (typeof patch.pinned === 'boolean' && actor.role === 'admin') {
    room.pinned = patch.pinned;
    appendModLog(db, actor, patch.pinned ? 'PIN_ROOM' : 'UNPIN_ROOM', room.name);
  }
  saveDb(db);
  return room;
}

export function deleteRoom(roomId, actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['admin']);
  const room = db.rooms.find((r) => r.id === roomId);
  if (!room) throw new Error('Room not found.');
  db.rooms = db.rooms.filter((r) => r.id !== roomId);
  delete db.messagesByRoom[roomId];
  appendModLog(db, actor, 'DELETE_ROOM', room.name);
  saveDb(db);
  return true;
}

export function listModLogs(actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['moderator', 'admin']);
  return db.modLogs || [];
}

/* ==================== ADMIN PORTAL: USERS, ROLES, SETTINGS & DB ==================== */
export function listUsers(actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['moderator', 'admin']);
  return db.users.map(sanitizeUser);
}

export function setUserRole(targetUserId, newRole, actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['admin']);
  if (!['user', 'moderator', 'admin'].includes(newRole)) {
    throw new Error('Invalid role.');
  }
  const target = db.users.find((u) => u.id === targetUserId);
  if (!target) throw new Error('User not found.');
  target.role = newRole;
  appendModLog(db, actor, 'CHANGE_ROLE', `${target.name} (${target.code})`, `Role -> ${newRole}`);
  saveDb(db);
  return sanitizeUser(target);
}

export function setUserSanction(targetUserId, { banned, banReason = '', mutedMinutes = 0 } = {}, actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['moderator', 'admin']);
  const target = db.users.find((u) => u.id === targetUserId);
  if (!target) throw new Error('User not found.');
  if (target.role === 'admin' && actor.id !== target.id) {
    throw new Error('Cannot sanction another administrator.');
  }
  if (typeof banned === 'boolean') {
    target.banned = banned;
    target.banReason = banned ? banReason || 'Safety violation' : '';
    appendModLog(db, actor, banned ? 'BAN_USER' : 'UNBAN_USER', `${target.name} (${target.code})`, banReason);
  }
  if (mutedMinutes === 0 && target.mutedUntil) {
    target.mutedUntil = null;
    appendModLog(db, actor, 'UNMUTE_USER', `${target.name} (${target.code})`);
  } else if (mutedMinutes > 0) {
    target.mutedUntil = new Date(Date.now() + mutedMinutes * 60 * 1000).toISOString();
    appendModLog(db, actor, 'MUTE_USER', `${target.name} (${target.code})`, `${mutedMinutes} min`);
  }
  saveDb(db);
  return sanitizeUser(target);
}

export function createStaffUser({ name, email, password, role = 'moderator' }, actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['admin']);
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!name?.trim() || !cleanEmail.includes('@') || String(password || '').length < 6) {
    throw new Error('Name, valid email, and 6+ char password are required.');
  }
  if (db.users.some((u) => u.email?.toLowerCase() === cleanEmail)) {
    throw new Error('User with that email already exists.');
  }
  const now = new Date().toISOString();
  const staff = {
    id: makeId('staff'),
    code: generateVeCode(db.users),
    name: name.trim().slice(0, 28),
    email: cleanEmail,
    passwordHash: hashPasswordSync(password),
    role: ['user', 'moderator', 'admin'].includes(role) ? role : 'moderator',
    isGuest: false,
    verified18Plus: true,
    language: 'English',
    interests: ['Tech', 'Music'],
    bio: `${role} at VibeEcho`,
    banned: false,
    banReason: '',
    mutedUntil: null,
    warnings: 0,
    blockedIds: [],
    friends: [],
    createdAt: now,
    lastActiveAt: now,
  };
  db.users.push(staff);
  appendModLog(db, actor, 'CREATE_STAFF', `${staff.name} (${staff.email})`, `Role: ${staff.role}`);
  saveDb(db);
  return sanitizeUser(staff);
}

export function getSettings() {
  const db = loadDb();
  return db.settings;
}

export function updateSettings(patch = {}, actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  const isAutoModOnly = Object.keys(patch).every((k) => k === 'autoMod');
  assertStaff(actor, isAutoModOnly ? ['moderator', 'admin'] : ['admin']);

  db.settings = {
    ...db.settings,
    ...patch,
    autoMod: patch.autoMod ? { ...db.settings.autoMod, ...patch.autoMod } : db.settings.autoMod,
  };
  appendModLog(db, actor, 'UPDATE_SETTINGS', isAutoModOnly ? 'Auto-Mod Rules' : 'Platform Settings');
  saveDb(db);
  return db.settings;
}

export function getAnalyticsSummary(actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['moderator', 'admin']);
  const totalMessages = Object.values(db.messagesByRoom || {}).reduce((s, arr) => s + (arr?.length || 0), 0);
  return {
    totalUsers: db.users.length,
    registeredUsers: db.users.filter((u) => !u.isGuest).length,
    guestUsers: db.users.filter((u) => u.isGuest).length,
    admins: db.users.filter((u) => u.role === 'admin').length,
    moderators: db.users.filter((u) => u.role === 'moderator').length,
    bannedUsers: db.users.filter((u) => u.banned).length,
    publicRooms: db.rooms.filter((r) => !r.isPrivate).length,
    privateRooms: db.rooms.filter((r) => r.isPrivate).length,
    totalMessages,
    pendingReports: db.reports.filter((r) => r.status === 'pending').length,
    resolvedReports: db.reports.filter((r) => r.status === 'resolved').length,
  };
}

export function exportDatabaseJson(actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['admin']);
  return JSON.stringify(db, null, 2);
}

export function importDatabaseJson(jsonText, actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['admin']);
  const parsed = JSON.parse(jsonText);
  if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.rooms)) {
    throw new Error('Invalid VibeEcho backup JSON format.');
  }
  saveDb(parsed);
  return true;
}

export function resetDatabaseToSeed(actorUserId = null) {
  const db = loadDb();
  const actor = getActor(db, actorUserId);
  assertStaff(actor, ['admin']);
  const seeded = buildInitialDatabase();
  saveDb(seeded);
  return seeded;
}
