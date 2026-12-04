import mqtt from 'mqtt';

const CHANNEL_NAME = 'vibeecho_rt_v1';
const TOPIC_PREFIX = 'vibeecho/v1';
const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

const PRACTICE_BOT_PROFILES = [
  { name: 'Aanya_Reads', code: 'VE-4108', language: 'Hindi / Hinglish', ageBracket: '18–24', vibe: 'Deep Talk', region: 'North India', interests: ['Books', 'Hindi', 'Music', 'Late Night'] },
  { name: 'Kabir_Code', code: 'VE-5920', language: 'English', ageBracket: '25–34', vibe: 'Study / Career', region: 'South India', interests: ['Coding', 'Tech', 'Gaming', 'Startups'] },
  { name: 'Riya_ARMY', code: 'VE-7314', language: 'Hindi / Hinglish', ageBracket: '18–24', vibe: 'Music & Movies', region: 'West India', interests: ['K-Pop', 'Music', 'Movies', 'Chai & Coffee'] },
  { name: 'Dev_Chai', code: 'VE-2849', language: 'Hindi / Hinglish', ageBracket: '18–24', vibe: 'Fun & Games', region: 'East India', interests: ['Cricket', 'Exam Prep', 'Hinglish', 'Travel'] },
];

export function scoreMatchCompatibility(me = {}, peer = {}, { relaxFilters = false } = {}) {
  const myLang = me.language || 'All Languages';
  const peerLang = peer.language || 'All Languages';
  const langOk = relaxFilters || myLang === 'All Languages' || peerLang === 'All Languages' || myLang === peerLang;

  const myAge = me.ageBracket || 'Any Age';
  const peerAge = peer.ageBracket || 'Any Age';
  const ageOk = relaxFilters || myAge === 'Any Age' || peerAge === 'Any Age' || myAge === peerAge;

  const myVibe = me.vibe || 'Any Vibe';
  const peerVibe = peer.vibe || 'Any Vibe';
  const vibeOk = relaxFilters || myVibe === 'Any Vibe' || peerVibe === 'Any Vibe' || myVibe === peerVibe;

  const myRegion = me.region || 'All India';
  const peerRegion = peer.region || 'All India';
  const regionOk =
    relaxFilters ||
    myRegion === 'All India' ||
    myRegion === 'Global' ||
    peerRegion === 'All India' ||
    peerRegion === 'Global' ||
    myRegion === peerRegion;

  const myInterests = Array.isArray(me.interests) ? me.interests : [];
  const peerInterests = Array.isArray(peer.interests) ? peer.interests : [];
  const sharedTags = peerInterests.filter((t) => myInterests.includes(t));

  let score = sharedTags.length * 15;
  if (myLang !== 'All Languages' && peerLang === myLang) score += 20;
  if (myAge !== 'Any Age' && peerAge === myAge) score += 10;
  if (myVibe !== 'Any Vibe' && peerVibe === myVibe) score += 15;
  if (myRegion === peerRegion) score += 5;

  return {
    compatible: Boolean(langOk && ageOk && vibeOk && regionOk),
    score,
    sharedTags,
  };
}

export function computeVibeMatchScore(myAnswers = {}, peerAnswers = {}) {
  const keys = Object.keys(myAnswers).filter((k) => Boolean(myAnswers[k]) && Boolean(peerAnswers[k]));
  if (keys.length === 0) return { compared: 0, matched: 0, percent: 0 };
  const matched = keys.filter((k) => myAnswers[k] === peerAnswers[k]).length;
  return {
    compared: keys.length,
    matched,
    percent: Math.round((matched / keys.length) * 100),
  };
}

export function createRealtimeClient(tabId, { channel = 'global', onStatusChange, onPresenceChange } = {}) {
  const bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL_NAME) : null;
  const listeners = new Set();
  const seenEventIds = new Set();
  const seenQueue = [];
  const onlinePeers = new Map();

  let status = bc ? 'local' : 'connecting';
  let brokerIndex = 0;
  let mqttClient = null;
  let closed = false;
  let presenceTimer = null;
  let pruneTimer = null;

  const setStatus = (next) => {
    if (status === next) return;
    status = next;
    onStatusChange?.(next);
  };

  const emitPresence = () => {
    const cutoff = Date.now() - 32000;
    for (const [key, ts] of onlinePeers.entries()) {
      if (ts < cutoff) onlinePeers.delete(key);
    }
    onPresenceChange?.(Math.max(1, onlinePeers.size));
  };

  const markSeen = (evtId) => {
    if (!evtId) return false;
    if (seenEventIds.has(evtId)) return true;
    seenEventIds.add(evtId);
    seenQueue.push(evtId);
    if (seenQueue.length > 260) {
      const oldest = seenQueue.shift();
      seenEventIds.delete(oldest);
    }
    return false;
  };

  const dispatchEvent = (evt) => {
    if (!evt || evt.fromTab === tabId) return;
    if (evt.evtId && markSeen(evt.evtId)) return;
    if (evt.type === 'PRESENCE_PING') {
      onlinePeers.set(evt.fromTab, Date.now());
      emitPresence();
      return;
    }
    listeners.forEach((fn) => {
      try {
        fn(evt);
      } catch {
        // isolate subscriber errors
      }
    });
  };

  onlinePeers.set(tabId, Date.now());

  if (bc) {
    bc.onmessage = (event) => {
      dispatchEvent(event?.data);
    };
  }

  const connectMqtt = (idx) => {
    if (closed || typeof window === 'undefined') return;
    const brokerUrl = BROKERS[idx % BROKERS.length];
    setStatus('connecting');
    try {
      const client = mqtt.connect(brokerUrl, {
        clientId: `ve_${tabId}_${Math.random().toString(36).slice(2, 6)}`,
        clean: true,
        connectTimeout: 6500,
        reconnectPeriod: 4500,
        keepalive: 25,
      });
      mqttClient = client;

      client.on('connect', () => {
        if (closed) {
          client.end(true);
          return;
        }
        setStatus('global');
        client.subscribe([
          `${TOPIC_PREFIX}/${channel}`,
          `${TOPIC_PREFIX}/presence`,
          `${TOPIC_PREFIX}/mod`,
        ], { qos: 0 });
        const pingEvt = {
          evtId: `p-${tabId}-${Date.now()}`,
          type: 'PRESENCE_PING',
          payload: { channel },
          fromTab: tabId,
          ts: Date.now(),
        };
        client.publish(`${TOPIC_PREFIX}/presence`, JSON.stringify(pingEvt), { qos: 0, retain: false });
      });

      client.on('message', (_topic, buf) => {
        try {
          const parsed = JSON.parse(buf.toString());
          dispatchEvent(parsed);
        } catch {
          // ignore malformed frames
        }
      });

      client.on('error', () => {
        if (closed) return;
        if (status !== 'global' && brokerIndex < BROKERS.length - 1) {
          brokerIndex += 1;
          client.end(true);
          connectMqtt(brokerIndex);
        } else if (status !== 'global') {
          setStatus(bc ? 'local' : 'offline');
        }
      });

      client.on('offline', () => {
        if (!closed && status === 'global') {
          setStatus(bc ? 'local' : 'connecting');
        }
      });
    } catch {
      setStatus(bc ? 'local' : 'offline');
    }
  };

  if (typeof window !== 'undefined') {
    connectMqtt(0);
    presenceTimer = setInterval(() => {
      onlinePeers.set(tabId, Date.now());
      const pingEvt = {
        evtId: `p-${tabId}-${Date.now()}`,
        type: 'PRESENCE_PING',
        payload: { channel },
        fromTab: tabId,
        ts: Date.now(),
      };
      bc?.postMessage(pingEvt);
      if (mqttClient?.connected) {
        mqttClient.publish(`${TOPIC_PREFIX}/presence`, JSON.stringify(pingEvt), { qos: 0, retain: false });
      }
      emitPresence();
    }, 12000);

    pruneTimer = setInterval(emitPresence, 15000);
  }

  return {
    publish(type, payload = {}, targetChannel = channel) {
      const evt = {
        evtId: `${tabId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type,
        payload,
        fromTab: tabId,
        ts: Date.now(),
      };
      const wireEvt = JSON.parse(JSON.stringify(evt));
      markSeen(evt.evtId);
      try {
        bc?.postMessage(wireEvt);
      } catch {
        // Keep MQTT signaling available if a payload cannot be cloned locally.
      }
      if (mqttClient?.connected) {
        mqttClient.publish(`${TOPIC_PREFIX}/${targetChannel}`, JSON.stringify(wireEvt), { qos: 0, retain: false });
      }
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getStatus() {
      return status;
    },
    getOnlineCount() {
      return Math.max(1, onlinePeers.size);
    },
    close() {
      closed = true;
      clearInterval(presenceTimer);
      clearInterval(pruneTimer);
      listeners.clear();
      bc?.close();
      try {
        mqttClient?.end(true);
      } catch {
        // ignore close error
      }
    },
  };
}

export function pickPracticePartner(userInterests = []) {
  const sorted = [...PRACTICE_BOT_PROFILES].sort((a, b) => {
    const scoreA = a.interests.filter((t) => userInterests.includes(t)).length;
    const scoreB = b.interests.filter((t) => userInterests.includes(t)).length;
    return scoreB - scoreA;
  });
  return sorted[Math.floor(Math.random() * Math.min(2, sorted.length))] || PRACTICE_BOT_PROFILES[0];
}

export function generatePracticeReply(userText, partner, sharedTags = [], kind = 'text') {
  if (kind === 'sticker') {
    const stickerReplies = [
      'Haha love that sticker! 😂 Drop a Vibe Match quiz from Games!',
      '10/10 sticker energy right there ✨ What are you up to today?',
      'Wait that sticker is such a mood 🙌 Have you tried the Red Flag game yet?',
    ];
    return stickerReplies[Math.floor(Math.random() * stickerReplies.length)];
  }
  if (kind === 'voice') {
    return 'Nice ephemeral voice note! 🎙️ (Nothing is stored on any server — clears on exit!)';
  }
  if (kind === 'photo') {
    return 'Saw the blurred ephemeral snap preview 📸 Glad it auto-clears cleanly when we disconnect!';
  }
  const lower = String(userText || '').toLowerCase();
  if (/^(hi|hello|hey|namaste|hii|yo)\b/.test(lower)) {
    return sharedTags.length
      ? `Hey! Nice to match — looks like we both enjoy ${sharedTags.slice(0, 2).join(' & ')}! Kaise ho? 😊`
      : `Hey${partner ? '' : ''} there! Zero data stored here — how is your day going?`;
  }
  if (lower.includes('how are you') || lower.includes('kaise ho') || lower.includes('kya haal')) {
    return 'Doing great! Just chilling online. Tum sunao, aaj kya chal raha hai?';
  }
  if (lower.includes('red flag') || lower.includes('green flag') || lower.includes('beige flag')) {
    return 'Haha honestly I agree with that vote! Hit Next Card in Red Flag to debate another one 👀';
  }
  if (lower.includes('vibe match')) {
    return 'Check the Vibe Match tab in Games — I just locked in my answers too! Let’s see our % score ✨';
  }
  if (lower.includes('song') || lower.includes('music') || lower.includes('k-pop') || lower.includes('bts')) {
    return 'Honestly my playlist has been on repeat all week 🎧 What track are you hooked on lately?';
  }
  if (lower.includes('exam') || lower.includes('study') || lower.includes('bpsc') || lower.includes('ssc')) {
    return 'Respect the grind! Taking a short VibeEcho break helps reset focus — kitne ghante padha aaj?';
  }
  const replies = [
    'Haha totally relate to that! Click Reply or drop a reaction emoji on messages anytime ✨',
    'Interesting point! Want to play Vibe Match, Red Flag, or Math Quiz from the Games panel?',
    'Same here tbh! Waise what keeps you up this late normally — music, movies, or coding?',
    'That actually sounds pretty cool 🙌 Tell me more!',
  ];
  return replies[Math.floor(Math.random() * replies.length)];
}
