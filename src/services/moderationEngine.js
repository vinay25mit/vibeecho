const URL_REGEX = /(?:https?:\/\/|www\.|[a-z0-9-]+\.(?:com|in|net|org|ly|co|me)\/)\S+/i;
const PHONE_REGEX = /(?:\+?\d[\d\s-]{8,}\d)/;

export function moderateMessage(rawText, autoModRules = {}, recentTimestamps = [], now = Date.now()) {
  const text = String(rawText || '').trim();
  if (!text) {
    return { allowed: false, reason: 'Message cannot be empty.', flags: ['empty'] };
  }
  if (text.length > 600) {
    return { allowed: false, reason: 'Message exceeds 600 character limit.', flags: ['too_long'] };
  }

  if (!autoModRules || autoModRules.enabled === false) {
    return { allowed: true, reason: null, flags: [] };
  }

  const maxMsgs = Math.max(2, Number(autoModRules.spamMaxMessages) || 5);
  const windowMs = Math.max(2, Number(autoModRules.spamWindowSeconds) || 8) * 1000;
  const recentCount = (Array.isArray(recentTimestamps) ? recentTimestamps : []).filter((ts) => now - ts < windowMs).length;
  if (recentCount >= maxMsgs) {
    return {
      allowed: false,
      reason: `Slow down — anti-spam limit reached (${maxMsgs} messages per ${Math.round(windowMs / 1000)}s).`,
      flags: ['spam_rate'],
    };
  }

  const lower = text.toLowerCase();
  const blockedWords = Array.isArray(autoModRules.blockedWords) ? autoModRules.blockedWords : [];
  for (const word of blockedWords) {
    const clean = String(word || '').trim().toLowerCase();
    if (clean && lower.includes(clean)) {
      return {
        allowed: false,
        reason: `Blocked by safety filter (restricted phrase detected).`,
        flags: ['blocked_word'],
      };
    }
  }

  if (autoModRules.blockLinks && URL_REGEX.test(text)) {
    return {
      allowed: false,
      reason: 'External links are blocked by room safety rules.',
      flags: ['link'],
    };
  }

  if (autoModRules.blockPhoneNumbers && PHONE_REGEX.test(text)) {
    return {
      allowed: false,
      reason: 'Phone numbers cannot be shared for your safety.',
      flags: ['phone'],
    };
  }

  return { allowed: true, reason: null, flags: [] };
}
