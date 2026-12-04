import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CornerUpLeft,
  Eye,
  Flag,
  KeyRound,
  LoaderCircle,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Send,
  ShieldAlert,
  SkipForward,
  Smile,
  Sparkles,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import {
  AGE_BRACKETS,
  INTEREST_TAGS,
  LANGUAGES,
  QUICK_REACTIONS,
  REGIONS,
  STICKER_PACK,
  VIBE_FILTERS,
} from '../data/seedData';
import { addFriend, blockUser, createPrivateRoom, submitReport } from '../services/dataStore';
import { moderateMessage } from '../services/moderationEngine';
import {
  createRealtimeClient,
  generatePracticeReply,
  pickPracticePartner,
  scoreMatchCompatibility,
} from '../services/realtimeAdapter';
import ChatMiniGames from '../components/ChatMiniGames';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxW = 460;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.56);
        if (dataUrl.length > 115000) {
          reject(new Error('Compressed photo exceeds 90 KB ephemeral limit. Choose a smaller image.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Audio encoding failed.'));
    reader.readAsDataURL(blob);
  });
}

export default function RandomChatPage({ user, settings, onUserUpdated, onOpenPrivateRoom }) {
  const [tabId] = useState(() => `tab-${Math.random().toString(36).slice(2, 9)}`);
  const [selectedTags, setSelectedTags] = useState(user?.interests || ['Hindi', 'Music']);
  const [preferredLanguage, setPreferredLanguage] = useState(user?.language || 'Hindi / Hinglish');
  const [ageBracket, setAgeBracket] = useState(user?.ageBracket || 'Any Age');
  const [vibeFilter, setVibeFilter] = useState(user?.vibe || 'Any Vibe');
  const [regionFilter, setRegionFilter] = useState(user?.region || 'All India');
  const [practiceFallback, setPracticeFallback] = useState(true);

  const [relayStatus, setRelayStatus] = useState('connecting');
  const [onlineCount, setOnlineCount] = useState(1);

  const [matchState, setMatchState] = useState('idle'); // 'idle' | 'searching' | 'connected' | 'ended'
  const [sessionId, setSessionId] = useState('');
  const [partner, setPartner] = useState(null);
  const [messages, setMessages] = useState([]);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [inputText, setInputText] = useState('');
  const [replyTarget, setReplyTarget] = useState(null);
  const [showStickers, setShowStickers] = useState(false);
  const [revealedPhotos, setRevealedPhotos] = useState({});
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tttBoard, setTttBoard] = useState(Array(9).fill(''));
  const [gameState, setGameState] = useState({ peerVibeAnswers: {}, peerRedFlag: null, peerWyrVote: null, peerMath: null });

  const [callState, setCallState] = useState('idle'); // 'idle' | 'outgoing' | 'incoming' | 'active'
  const [callMode, setCallMode] = useState('audio'); // 'audio' | 'video'
  const [callStatus, setCallStatus] = useState('');
  const [needsPlayback, setNeedsPlayback] = useState(false);

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('Harassment or abusive language');
  const [reportDetails, setReportDetails] = useState('');

  const rtRef = useRef(null);
  const recentTimestampsRef = useRef([]);
  const streamEndRef = useRef(null);
  const searchTimerRef = useRef(null);
  const fallbackTimerRef = useRef(null);
  const searchPulseRef = useRef(null);
  const searchStartRef = useRef(0);
  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordStopTimerRef = useRef(null);

  const pcRef = useRef(null);
  const callSetupRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const pendingIceRef = useRef([]);
  const remoteVideoRef = useRef(null);
  const localVideoRef = useRef(null);

  const stateRef = useRef({ matchState, sessionId, partner, user, preferredLanguage, ageBracket, vibeFilter, regionFilter, selectedTags, onlineCount });
  stateRef.current = { matchState, sessionId, partner, user, preferredLanguage, ageBracket, vibeFilter, regionFilter, selectedTags, onlineCount };

  useEffect(() => {
    streamEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, partnerTyping]);

  const cleanupCall = (notifyPeer = false) => {
    if (notifyPeer && stateRef.current.sessionId && !stateRef.current.partner?.isBot) {
      rtRef.current?.publish('RTC_END', { sessionId: stateRef.current.sessionId });
    }
    try {
      pcRef.current?.close();
    } catch {
      // ignore
    }
    pcRef.current = null;
    callSetupRef.current = null;
    pendingIceRef.current = [];
    remoteStreamRef.current = null;
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    setCallState('idle');
    setCallStatus('');
    setNeedsPlayback(false);
  };

  const stopSearchTimers = () => {
    clearTimeout(searchTimerRef.current);
    clearInterval(searchPulseRef.current);
    clearInterval(fallbackTimerRef.current);
  };

  const flushPendingIce = async (pc) => {
    while (pcRef.current === pc && pc.remoteDescription && pendingIceRef.current.length) {
      const candidate = pendingIceRef.current.shift();
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        setError(err?.message || 'Could not apply a network candidate for this call.');
      }
    }
  };

  const startWebRtcPeer = (mode, isCaller, activeSessionId) => {
    if (callSetupRef.current) return callSetupRef.current;
    const setup = (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') {
          throw new Error('This browser does not support secure audio/video calls. Open VibeEcho over HTTPS and try a supported browser.');
        }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: mode === 'video' });
        localStreamRef.current = stream;

        const pc = new RTCPeerConnection(ICE_CONFIG);
        pcRef.current = pc;
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));

        pc.ontrack = (event) => {
          if (event.streams?.[0]) {
            remoteStreamRef.current = event.streams[0];
            if (remoteVideoRef.current) {
              remoteVideoRef.current.srcObject = event.streams[0];
              remoteVideoRef.current.play().then(() => setNeedsPlayback(false)).catch(() => setNeedsPlayback(true));
            }
          }
        };

        pc.onconnectionstatechange = () => {
          if (pcRef.current !== pc) return;
          if (pc.connectionState === 'failed') {
            setError('This network could not establish a direct call. Try switching Wi-Fi or mobile data.');
            cleanupCall(false);
          } else if (pc.connectionState === 'connected') {
            setError('');
            setCallStatus('Connected');
          } else if (pc.connectionState === 'connecting') {
            setCallStatus('Connecting…');
          }
        };

        pc.oniceconnectionstatechange = () => {
          if (pcRef.current !== pc) return;
          if (pc.iceConnectionState === 'disconnected') setCallStatus('Reconnecting…');
          if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') setCallStatus('Connected');
          if (pc.iceConnectionState === 'failed') {
            setError('This network blocks direct calls. Try another Wi-Fi or mobile network.');
            cleanupCall(false);
          }
        };

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            const candidate = event.candidate;
            rtRef.current?.publish('RTC_ICE', {
              sessionId: activeSessionId,
              candidate: {
                candidate: candidate.candidate,
                sdpMid: candidate.sdpMid,
                sdpMLineIndex: candidate.sdpMLineIndex,
                usernameFragment: candidate.usernameFragment,
              },
            });
          }
        };
        pc.onicecandidateerror = () => {
          if (pcRef.current === pc && pc.connectionState !== 'connected') setCallStatus('Checking network…');
        };

        setCallMode(mode);
        setCallState('active');
        setCallStatus('Connecting…');

        if (isCaller) {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          rtRef.current?.publish('RTC_OFFER', {
            sessionId: activeSessionId,
            mode,
            sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
          });
        }
      } catch (err) {
        cleanupCall(true);
        setError(err?.name === 'NotAllowedError' ? 'Allow camera and microphone access in your browser, then try the call again.' : err?.message || 'Could not start the call.');
      }
    })();
    callSetupRef.current = setup;
    return setup;
  };

  useEffect(() => {
    if (callState !== 'active') return;
    if (localVideoRef.current && localStreamRef.current) localVideoRef.current.srcObject = localStreamRef.current;
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
      remoteVideoRef.current.play().then(() => setNeedsPlayback(false)).catch(() => setNeedsPlayback(true));
    }
  }, [callState]);

  const enableRemotePlayback = () => {
    remoteVideoRef.current?.play().then(() => setNeedsPlayback(false)).catch(() => setNeedsPlayback(true));
  };

  useEffect(() => {
    const rt = createRealtimeClient(tabId, {
      channel: 'global',
      onStatusChange: (s) => setRelayStatus(s),
      onPresenceChange: (c) => setOnlineCount(c),
    });
    rtRef.current = rt;

    const resetSessionVisuals = () => {
      setTttBoard(Array(9).fill(''));
      setGameState({ peerVibeAnswers: {}, peerRedFlag: null, peerWyrVote: null, peerMath: null });
      setReplyTarget(null);
      setShowStickers(false);
      setRevealedPhotos({});
    };

    const unsub = rt.subscribe(async (evt) => {
      const cur = stateRef.current;
      if (evt.type === 'SEEK_MATCH' && cur.matchState === 'searching') {
        const peer = evt.payload;
        if (cur.user?.blockedIds?.includes(peer.code)) return;
        const relax = Date.now() - searchStartRef.current > 3200;
        const myProfile = {
          language: cur.preferredLanguage,
          ageBracket: cur.ageBracket,
          vibe: cur.vibeFilter,
          region: cur.regionFilter,
          interests: cur.selectedTags,
        };
        const compat = scoreMatchCompatibility(myProfile, peer, { relaxFilters: relax });
        if (!compat.compatible) return;

        // Deterministic tie-breaker so only one tab initiates MATCH_ACCEPTED when both search together
        if (tabId > evt.fromTab) return;

        stopSearchTimers();
        const newSessionId = [tabId, evt.fromTab].sort().join('_');
        rt.publish('MATCH_ACCEPTED', {
          sessionId: newSessionId,
          targetTab: evt.fromTab,
          partner: {
            id: cur.user.id,
            code: cur.user.code,
            name: cur.user.name,
            language: cur.preferredLanguage,
            ageBracket: cur.ageBracket,
            vibe: cur.vibeFilter,
            region: cur.regionFilter,
            interests: cur.selectedTags,
            isBot: false,
          },
        });
        setSessionId(newSessionId);
        setPartner({ ...peer, isBot: false });
        setMessages([{ id: 'sys-match', kind: 'system', text: `Matched with ${peer.name}.` }]);
        resetSessionVisuals();
        setMatchState('connected');
      } else if (evt.type === 'MATCH_ACCEPTED' && cur.matchState === 'searching' && evt.payload.targetTab === tabId) {
        stopSearchTimers();
        setSessionId(evt.payload.sessionId);
        setPartner({ ...evt.payload.partner, isBot: false });
        setMessages([{ id: 'sys-match', kind: 'system', text: `Matched with ${evt.payload.partner.name}.` }]);
        resetSessionVisuals();
        setMatchState('connected');
      } else if (evt.type === 'CHAT_MSG' && evt.payload.sessionId === cur.sessionId) {
        setPartnerTyping(false);
        setMessages((prev) => [...prev, evt.payload.message]);
      } else if (evt.type === 'MSG_REACT' && evt.payload.sessionId === cur.sessionId) {
        const { messageId, emoji, userCode } = evt.payload;
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id !== messageId) return m;
            const reactions = { ...(m.reactions || {}) };
            const list = Array.isArray(reactions[emoji]) ? [...reactions[emoji]] : [];
            const idx = list.indexOf(userCode);
            if (idx >= 0) list.splice(idx, 1);
            else list.push(userCode);
            if (list.length) reactions[emoji] = list;
            else delete reactions[emoji];
            return { ...m, reactions };
          }),
        );
      } else if (evt.type === 'TYPING' && evt.payload.sessionId === cur.sessionId) {
        setPartnerTyping(Boolean(evt.payload.typing));
      } else if (evt.type === 'TTT_MOVE' && evt.payload.sessionId === cur.sessionId) {
        setTttBoard(evt.payload.board);
      } else if (evt.type === 'MINI_GAME' && evt.payload.sessionId === cur.sessionId) {
        const { gameType, data } = evt.payload;
        setGameState((prev) => {
          if (gameType === 'VIBE_ANSWER') {
            return { ...prev, peerVibeAnswers: { ...prev.peerVibeAnswers, [data.qId]: data.choice } };
          }
          if (gameType === 'RED_FLAG_VOTE') return { ...prev, peerRedFlag: data };
          if (gameType === 'WYR_VOTE') return { ...prev, peerWyrVote: data };
          if (gameType === 'MATH_SCORE') return { ...prev, peerMath: data };
          return prev;
        });
      } else if (evt.type === 'RTC_REQ' && evt.payload.sessionId === cur.sessionId) {
        setCallMode(evt.payload.mode || 'audio');
        setCallState('incoming');
      } else if (evt.type === 'RTC_DECLINE' && evt.payload.sessionId === cur.sessionId) {
        setCallState('idle');
        setNotice('Stranger declined the optional call request. Staying text-only!');
      } else if (evt.type === 'RTC_ACCEPT' && evt.payload.sessionId === cur.sessionId) {
        await startWebRtcPeer(evt.payload.mode || 'audio', true, cur.sessionId);
      } else if (evt.type === 'RTC_OFFER' && evt.payload.sessionId === cur.sessionId) {
        try {
          if (!pcRef.current) await startWebRtcPeer(evt.payload.mode || 'audio', false, cur.sessionId);
          else if (callSetupRef.current) await callSetupRef.current;
          if (pcRef.current) {
            await pcRef.current.setRemoteDescription(new RTCSessionDescription(evt.payload.sdp));
            await flushPendingIce(pcRef.current);
            const ans = await pcRef.current.createAnswer();
            await pcRef.current.setLocalDescription(ans);
            rt.publish('RTC_ANSWER', {
              sessionId: cur.sessionId,
              sdp: { type: pcRef.current.localDescription.type, sdp: pcRef.current.localDescription.sdp },
            });
          }
        } catch (err) {
          cleanupCall(false);
          setError(err?.message || 'Could not connect the call. Check camera and microphone access, then try again.');
        }
      } else if (evt.type === 'RTC_ANSWER' && evt.payload.sessionId === cur.sessionId) {
        try {
          if (pcRef.current && evt.payload.sdp) {
            await pcRef.current.setRemoteDescription(new RTCSessionDescription(evt.payload.sdp));
            await flushPendingIce(pcRef.current);
          }
        } catch (err) {
          cleanupCall(false);
          setError(err?.message || 'Could not complete the call connection. Please try again.');
        }
      } else if (evt.type === 'RTC_ICE' && evt.payload.sessionId === cur.sessionId) {
        if (evt.payload.candidate) {
          const pc = pcRef.current;
          if (!pc || !pc.remoteDescription) {
            pendingIceRef.current.push(evt.payload.candidate);
          } else {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(evt.payload.candidate));
            } catch (err) {
              setError(err?.message || 'Could not apply a network candidate for this call.');
            }
          }
        }
      } else if (evt.type === 'RTC_END' && evt.payload.sessionId === cur.sessionId) {
        cleanupCall(false);
        setNotice('Optional P2P call ended cleanly.');
      } else if (evt.type === 'MOD_SANCTION' && evt.payload?.targetCode === cur.user?.code) {
        setError(`Moderator notice: You have been ${evt.payload.action} (${evt.payload.reason || 'Policy enforcement'}).`);
        if (evt.payload.action === 'ban') {
          cleanupCall(true);
          setMatchState('ended');
        }
      } else if (evt.type === 'END_CHAT' && evt.payload.sessionId === cur.sessionId) {
        cleanupCall(false);
        setMatchState('ended');
        setPartnerTyping(false);
        setMessages((prev) => [...prev, { id: `end-${Date.now()}`, kind: 'system', text: 'Stranger disconnected. History cleared from memory on next match.' }]);
      }
    });

    return () => {
      stopSearchTimers();
      clearTimeout(recordStopTimerRef.current);
      cleanupCall(false);
      unsub();
      rt.close();
    };
  }, [tabId]);

  const sharedTags = useMemo(
    () => (partner?.interests || []).filter((t) => selectedTags.includes(t)),
    [partner, selectedTags],
  );

  const toggleTag = (tag) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag].slice(0, 6)));
  };

  const broadcastSeek = () => {
    rtRef.current?.publish('SEEK_MATCH', {
      id: user.id,
      code: user.code,
      name: user.name,
      language: preferredLanguage,
      ageBracket,
      vibe: vibeFilter,
      region: regionFilter,
      interests: selectedTags,
    });
  };

  const startSearch = () => {
    if (user?.banned) {
      setError('Your account is banned from matching.');
      return;
    }
    stopSearchTimers();
    cleanupCall(true);
    setError('');
    setNotice('');
    setMessages([]);
    setPartner(null);
    setPartnerTyping(false);
    setReplyTarget(null);
    setShowStickers(false);
    setRevealedPhotos({});
    setTttBoard(Array(9).fill(''));
    setGameState({ peerVibeAnswers: {}, peerRedFlag: null, peerWyrVote: null, peerMath: null });

    if (matchState === 'connected' && sessionId && !partner?.isBot) {
      rtRef.current?.publish('END_CHAT', { sessionId });
    }
    setMatchState('searching');
    searchStartRef.current = Date.now();
    broadcastSeek();

    searchPulseRef.current = setInterval(broadcastSeek, 1250);
    if (practiceFallback) {
      const connectPracticePartner = () => {
        const current = stateRef.current;
        if (Date.now() - searchStartRef.current < 5 * 60 * 1000 || current.matchState !== 'searching' || current.onlineCount > 1) return;
        stopSearchTimers();
        const bot = pickPracticePartner(current.selectedTags);
        setSessionId(`practice-${Date.now()}`);
        setPartner({ ...bot, isBot: true });
        setMatchState('connected');
        setMessages([{ id: 'sys-bot', kind: 'system', text: `Chatting with practice partner ${bot.name}.` }]);
      };
      searchTimerRef.current = setTimeout(connectPracticePartner, 5 * 60 * 1000);
      fallbackTimerRef.current = setInterval(connectPracticePartner, 10000);
    }
  };

  const disconnectChat = (andRematch = false) => {
    stopSearchTimers();
    cleanupCall(true);
    if (sessionId && !partner?.isBot) {
      rtRef.current?.publish('END_CHAT', { sessionId });
    }
    if (andRematch) {
      startSearch();
    } else {
      setMatchState('ended');
      setMessages((prev) => [...prev, { id: `end-${Date.now()}`, kind: 'system', text: 'Conversation ended. Zero chat data saved.' }]);
    }
  };

  const pushMessage = ({ text = '', kind = 'self', sticker = null, mediaData = null }) => {
    if (matchState !== 'connected') return;
    if (user?.mutedUntil && Date.parse(user.mutedUntil) > Date.now()) {
      setError('You are temporarily muted by moderators.');
      return;
    }
    if (kind === 'self') {
      const check = moderateMessage(text, settings?.autoMod, recentTimestampsRef.current);
      if (!check.allowed) {
        setError(check.reason);
        return;
      }
    }
    setError('');
    recentTimestampsRef.current.push(Date.now());
    const msg = {
      id: `rm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: user.id,
      senderCode: user.code,
      senderName: user.name,
      text: String(text || '').trim(),
      kind,
      sticker,
      mediaData,
      replyTo: replyTarget ? { id: replyTarget.id, senderName: replyTarget.senderName, text: replyTarget.text || replyTarget.sticker?.label || '[Media]' } : null,
      reactions: {},
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, msg]);
    setReplyTarget(null);

    const peerKind = kind === 'self' ? 'other' : kind;
    if (partner?.isBot) {
      setPartnerTyping(true);
      setTimeout(() => {
        setPartnerTyping(false);
        const replyKind = sticker ? 'sticker' : kind === 'voice' ? 'voice' : kind === 'photo' ? 'photo' : 'text';
        const reply = generatePracticeReply(msg.text, partner, sharedTags, replyKind);
        setMessages((prev) => [
          ...prev,
          { id: `bot-${Date.now()}`, senderId: partner.code, senderCode: partner.code, senderName: partner.name, text: reply, kind: 'other', reactions: {}, createdAt: new Date().toISOString() },
        ]);
      }, 650);
    } else {
      rtRef.current?.publish('CHAT_MSG', { sessionId, message: { ...msg, kind: peerKind, isRemote: true } });
    }
  };

  const sendTextMessage = (rawOverride = null) => {
    const text = rawOverride !== null ? rawOverride : inputText;
    pushMessage({ text, kind: 'self' });
    if (rawOverride === null) setInputText('');
  };

  const toggleReaction = (messageId, emoji) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId) return m;
        const reactions = { ...(m.reactions || {}) };
        const list = Array.isArray(reactions[emoji]) ? [...reactions[emoji]] : [];
        const idx = list.indexOf(user.code);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(user.code);
        if (list.length) reactions[emoji] = list;
        else delete reactions[emoji];
        return { ...m, reactions };
      }),
    );
    if (sessionId && !partner?.isBot) {
      rtRef.current?.publish('MSG_REACT', { sessionId, messageId, emoji, userCode: user.code });
    }
  };

  const toggleVoiceRecording = async () => {
    if (isRecordingVoice) {
      clearTimeout(recordStopTimerRef.current);
      mediaRecorderRef.current?.stop();
      setIsRecordingVoice(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice notes are not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        const dataUrl = await blobToDataUrl(blob);
        if (String(dataUrl).length > 125000) {
          setError('Voice note exceeded 100 KB ephemeral relay limit. Try a shorter clip.');
          return;
        }
        pushMessage({ text: 'Ephemeral voice note', kind: 'voice', mediaData: dataUrl });
      };
      mr.start();
      setIsRecordingVoice(true);
      recordStopTimerRef.current = setTimeout(() => {
        if (mr.state === 'recording') mr.stop();
        setIsRecordingVoice(false);
      }, 10000);
    } catch {
      setError('Microphone permission denied.');
    }
  };

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      pushMessage({ text: 'Ephemeral blurred photo (vanishes on exit)', kind: 'photo', mediaData: dataUrl });
    } catch (err) {
      setError(err?.message || 'Could not process photo.');
    }
  };

  const requestCall = (mode) => {
    if (!sessionId || partner?.isBot) {
      setNotice('Optional Voice/Video calls work between two live browsers (unavailable with Practice Partner).');
      return;
    }
    setCallMode(mode);
    setCallState('outgoing');
    rtRef.current?.publish('RTC_REQ', { sessionId, mode });
  };

  const handleSaveFriend = () => {
    if (!partner) return;
    const updated = addFriend({ id: partner.id || partner.code, code: partner.code, name: partner.name });
    onUserUpdated(updated);
    setNotice(`Saved ${partner.name} (${partner.code}) to your local VibeFriends list!`);
  };

  const handleInvitePrivateRoom = () => {
    const room = createPrivateRoom({ name: `${user.name} & ${partner?.name || 'Guest'}` });
    const inviteMsg = `🔒 Created Private Room #${room.code} for us! Open Rooms & Join Code: ${room.code}`;
    sendTextMessage(inviteMsg);
    onOpenPrivateRoom(room.code);
  };

  const handleSubmitReport = (e) => {
    e.preventDefault();
    if (!partner) return;
    submitReport({
      reportedUserId: partner.id || partner.code,
      reportedUserCode: partner.code,
      reportedUserName: partner.name,
      roomId: 'random-chat',
      reason: reportReason,
      details: reportDetails,
      transcript: messages.filter((m) => m.kind !== 'system').slice(-10),
    });
    const updated = blockUser(partner.code);
    onUserUpdated(updated);
    setShowReportModal(false);
    setReportDetails('');
    setNotice('Report sent to Moderator Portal and user blocked.');
    disconnectChat(false);
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="ve-card" style={{ display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0 }}>1-on-1 Ephemeral Stranger Chat</h2>
              <span className="ve-badge moderator" style={{ gap: 6 }}>
                <span className="ve-live-dot" />
                {relayStatus === 'global' ? `${onlineCount} online` : relayStatus === 'local' ? 'Local' : 'Connecting…'}
              </span>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: 'var(--muted)' }}>
              Code: <strong style={{ color: 'var(--teal)' }}>{user.code}</strong>
            </p>
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 600 }}>
            <input type="checkbox" checked={practiceFallback} onChange={(e) => setPracticeFallback(e.target.checked)} />
            Practice partner when alone
          </label>
        </div>

        <div className="ve-grid-4">
          <label className="ve-field">
            <span>Language (Free)</span>
            <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)}>
              {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
          <label className="ve-field">
            <span>Age Filter (Free)</span>
            <select value={ageBracket} onChange={(e) => setAgeBracket(e.target.value)}>
              {AGE_BRACKETS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
          <label className="ve-field">
            <span>Vibe / Intent (Free)</span>
            <select value={vibeFilter} onChange={(e) => setVibeFilter(e.target.value)}>
              {VIBE_FILTERS.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
          <label className="ve-field">
            <span>Region (Free)</span>
            <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)}>
              {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {INTEREST_TAGS.slice(0, 12).map((tag) => (
            <button key={tag} type="button" className={`ve-tag${selectedTags.includes(tag) ? ' active' : ''}`} onClick={() => toggleTag(tag)}>
              #{tag}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="ve-btn ve-btn-coral" onClick={() => (matchState === 'connected' ? disconnectChat(true) : startSearch())}>
            {matchState === 'connected' ? <SkipForward size={17} /> : matchState === 'searching' ? <LoaderCircle size={17} className="ve-spin" /> : <Sparkles size={17} />}
            {matchState === 'searching' ? 'Searching…' : matchState === 'connected' ? 'Next Stranger' : 'Find Stranger'}
          </button>
          {matchState === 'connected' && partner && (
            <>
              <button type="button" className="ve-btn ve-btn-teal ve-btn-sm" onClick={handleInvitePrivateRoom}>
                <KeyRound size={14} /> Private 6-Digit Room
              </button>
              <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={handleSaveFriend}>
                <UserPlus size={14} /> Save Friend
              </button>
              {!partner.isBot && settings?.allowOptionalP2PCalls !== false && callState === 'idle' && (
                <>
                  <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => requestCall('audio')}>
                    <Phone size={14} /> Voice Call
                  </button>
                  <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => requestCall('video')}>
                    <Video size={14} /> Video Call
                  </button>
                </>
              )}
              <button type="button" className="ve-btn ve-btn-danger ve-btn-sm" onClick={() => setShowReportModal(true)}>
                <Flag size={14} /> Report &amp; Block
              </button>
            </>
          )}
        </div>
      </div>

      {notice && <div className="ve-alert success">{notice}</div>}
      {error && <div className={`ve-alert error${matchState === 'connected' ? ' ve-chat-error' : ''}`}><ShieldAlert size={16} /> {error}</div>}

      {callState === 'incoming' && (
        <div className="ve-alert info ve-call-notice" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span><strong>{partner?.name}</strong> is calling ({callMode}).</span>
          <span style={{ display: 'inline-flex', gap: 8 }}>
            <button type="button" className="ve-btn ve-btn-teal ve-btn-sm" onClick={async () => {
              rtRef.current?.publish('RTC_ACCEPT', { sessionId, mode: callMode });
              await startWebRtcPeer(callMode, false, sessionId);
            }}>
              Accept
            </button>
            <button type="button" className="ve-btn ve-btn-danger ve-btn-sm" onClick={() => {
              rtRef.current?.publish('RTC_DECLINE', { sessionId });
              setCallState('idle');
            }}>
              Decline
            </button>
          </span>
        </div>
      )}

      {callState === 'outgoing' && (
        <div className="ve-alert info ve-call-notice" style={{ justifyContent: 'space-between' }}>
          <span>Calling {partner?.name}…</span>
          <button type="button" className="ve-btn ve-btn-danger ve-btn-sm" onClick={() => cleanupCall(true)}>Cancel</button>
        </div>
      )}

      {callState === 'active' && (
        <div className={`ve-call-screen ${callMode === 'video' ? 'video-call' : 'audio-call'}`} role="dialog" aria-modal="true" aria-label={`${callMode} call with ${partner?.name || 'stranger'}`}>
          <video ref={remoteVideoRef} autoPlay playsInline className={`ve-call-remote${callMode === 'audio' ? ' audio-only' : ''}`} onClick={enableRemotePlayback} />
          {callMode === 'video' ? (
            <video ref={localVideoRef} autoPlay muted playsInline className="ve-call-local" />
          ) : (
            <div className="ve-audio-call-center">
              <div className="ve-audio-call-avatar">{(partner?.name || 'V')[0].toUpperCase()}</div>
              <strong>{partner?.name}</strong>
              <span>Audio call</span>
            </div>
          )}
          <div className="ve-call-topline">
            <span>{callMode === 'video' ? 'Video call' : 'Audio call'}</span>
            <span className="ve-call-status"><i /> {callStatus || 'Connecting…'}</span>
          </div>
          {needsPlayback && (
            <button type="button" className="ve-btn ve-btn-outline ve-call-play" onClick={enableRemotePlayback}>Tap to hear</button>
          )}
          <div className="ve-call-controls">
            <span>{partner?.name}</span>
            <button type="button" className="ve-btn ve-btn-danger" onClick={() => cleanupCall(true)}>
              <PhoneOff size={17} /> End call
            </button>
          </div>
        </div>
      )}

      <div className={`ve-chat-wrap${matchState === 'connected' ? ' chat-focus' : ''}`}>
        <div className="ve-card ve-chat-panel" style={{ display: 'grid', gap: 12 }}>
          <div className="ve-chat-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong>
              {matchState === 'connected' && partner
                ? `Connected: ${partner.name} (${partner.code})`
                : matchState === 'searching'
                  ? 'Matching filters globally…'
                  : 'Ready to Match'}
            </strong>
            {sharedTags.length > 0 && (
              <span className="ve-mono">Shared: {sharedTags.map((t) => `#${t}`).join(' ')}</span>
            )}
            {matchState === 'connected' && (
              <div className="ve-chat-actions">
                {!partner?.isBot && settings?.allowOptionalP2PCalls !== false && callState === 'idle' && <>
                  <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => requestCall('audio')} aria-label="Start voice call" title="Voice call"><Phone size={15} /></button>
                  <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => requestCall('video')} aria-label="Start video call" title="Video call"><Video size={15} /></button>
                </>}
                <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => disconnectChat(true)}>
                  <SkipForward size={15} /> Next
                </button>
                <button type="button" className="ve-btn ve-btn-danger ve-btn-sm" onClick={() => disconnectChat(false)} aria-label="Leave chat">
                  <X size={15} /> Leave
                </button>
              </div>
            )}
          </div>

          {matchState === 'searching' && (
            <div className="ve-search-status" role="status" aria-live="polite">
              <span className="ve-search-orbit"><span /></span>
              <div>
                <strong>Finding your next vibe</strong>
                <p>Connecting to the live pool · {Math.max(1, onlineCount)} online</p>
                {practiceFallback && <small>Practice partner after 5 minutes if no one is online.</small>}
              </div>
            </div>
          )}
          <div className={`ve-chat-stream${matchState === 'searching' ? ' is-searching' : ''}`}>
            {messages.length === 0 && (
              <div className="ve-msg system">Find someone to start chatting.</div>
            )}
            {messages.map((m) => {
              const isSelf = m.senderId === user.id && !m.isRemote;
              const bubbleCls = m.kind === 'system' ? 'system' : isSelf ? 'self' : 'other';
              return (
                <div key={m.id} className={`ve-msg ${bubbleCls}`}>
                  {m.kind !== 'system' && !isSelf && (
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, opacity: 0.8, marginBottom: 3 }}>{m.senderName}</div>
                  )}
                  {m.replyTo && (
                    <div className="ve-quote-preview">
                      Replying to <strong>{m.replyTo.senderName}</strong>: {String(m.replyTo.text).slice(0, 70)}
                    </div>
                  )}

                  {m.kind === 'sticker' && m.sticker ? (
                    <div className="ve-sticker-bubble" style={{ background: m.sticker.bg }}>
                      <span style={{ fontSize: '1.6rem' }}>{m.sticker.emoji}</span>
                      <span>{m.sticker.label}</span>
                    </div>
                  ) : m.kind === 'voice' && m.mediaData ? (
                    <div style={{ display: 'grid', gap: 4 }}>
                      <span style={{ fontSize: '0.76rem', fontWeight: 700 }}>🎙️ Voice note</span>
                      <audio controls src={m.mediaData} style={{ maxWidth: 230, height: 34 }} />
                    </div>
                  ) : m.kind === 'photo' && m.mediaData ? (
                    <div style={{ display: 'grid', gap: 6 }}>
                      <img
                        src={m.mediaData}
                        alt="Ephemeral drop"
                        className={`ve-blurred-photo${revealedPhotos[m.id] ? ' revealed' : ''}`}
                      />
                      <button
                        type="button"
                        className="ve-btn ve-btn-outline ve-btn-sm"
                        onClick={() => setRevealedPhotos((p) => ({ ...p, [m.id]: !p[m.id] }))}
                      >
                        <Eye size={13} /> {revealedPhotos[m.id] ? 'Blur Photo' : 'Tap to Reveal Ephemeral Photo'}
                      </button>
                    </div>
                  ) : (
                    <span>{m.text}</span>
                  )}

                  {m.kind !== 'system' && (
                    <div className="ve-reactions-row">
                      {QUICK_REACTIONS.map((em) => {
                        const voters = m.reactions?.[em] || [];
                        return (
                          <button
                            key={em}
                            type="button"
                            className="ve-reaction-pill"
                            onClick={() => toggleReaction(m.id, em)}
                            style={{ opacity: voters.length ? 1 : 0.62, borderColor: voters.includes(user.code) ? 'var(--teal)' : undefined }}
                          >
                            {em}{voters.length ? ` ${voters.length}` : ''}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className="ve-reaction-pill"
                        onClick={() => setReplyTarget(m)}
                        title="Reply to message"
                      >
                        <CornerUpLeft size={11} /> Reply
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {partnerTyping && <div className="ve-msg system">{partner?.name || 'Stranger'} is typing…</div>}
            <div ref={streamEndRef} />
          </div>

          {replyTarget && (
            <div className="ve-alert info" style={{ padding: '7px 12px', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.8rem' }}>
                Replying to <strong>{replyTarget.senderName}</strong>: {String(replyTarget.text || replyTarget.sticker?.label || 'Media').slice(0, 60)}
              </span>
              <button type="button" onClick={() => setReplyTarget(null)} style={{ border: 'none', background: 'transparent', color: 'inherit' }}>
                <X size={14} />
              </button>
            </div>
          )}

          {showStickers && (
            <div className="ve-sticker-grid">
              {STICKER_PACK.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className="ve-sticker-tile"
                  style={{ background: st.bg }}
                  onClick={() => {
                    pushMessage({ text: `${st.emoji} ${st.label}`, kind: 'sticker', sticker: st });
                    setShowStickers(false);
                  }}
                >
                  <span style={{ fontSize: '1.35rem' }}>{st.emoji}</span>
                  <span>{st.label}</span>
                </button>
              ))}
            </div>
          )}

          <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoSelect} />

          <form
            onSubmit={(e) => { e.preventDefault(); sendTextMessage(); }}
            className="ve-chat-composer"
            style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}
          >
            <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" disabled={matchState !== 'connected'} onClick={() => setShowStickers((s) => !s)} title="Stickers">
              <Smile size={16} />
            </button>
            <button type="button" className={`ve-btn ve-btn-sm ${isRecordingVoice ? 've-btn-danger' : 've-btn-outline'}`} disabled={matchState !== 'connected'} onClick={toggleVoiceRecording} title="Ephemeral Voice Note (max 10s)">
              {isRecordingVoice ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
            <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" disabled={matchState !== 'connected'} onClick={() => fileInputRef.current?.click()} title="Ephemeral Blurred Photo">
              <Camera size={16} />
            </button>
            <input
              value={inputText}
              disabled={matchState !== 'connected'}
              onChange={(e) => {
                setInputText(e.target.value);
                if (!partner?.isBot && sessionId) rtRef.current?.publish('TYPING', { sessionId, typing: e.target.value.length > 0 });
              }}
              placeholder={matchState === 'connected' ? 'Write a message…' : 'Find someone to start chatting'}
              style={{ flex: 1, minWidth: 160, padding: '10px 13px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }}
            />
            <button type="submit" className="ve-btn ve-btn-coral" disabled={matchState !== 'connected' || !inputText.trim()}>
              <Send size={16} /> Send
            </button>
          </form>
        </div>

        <ChatMiniGames
          onSendPrompt={(txt) => sendTextMessage(txt)}
          tttBoard={tttBoard}
          setTttBoard={setTttBoard}
          isBotOpponent={Boolean(partner?.isBot)}
          onEmitGameMove={(board) => {
            if (sessionId && !partner?.isBot) rtRef.current?.publish('TTT_MOVE', { sessionId, board });
          }}
          gameState={gameState}
          onEmitMiniGame={(gameType, data) => {
            if (sessionId && !partner?.isBot) rtRef.current?.publish('MINI_GAME', { sessionId, gameType, data });
          }}
        />
      </div>

      {showReportModal && (
        <div className="ve-modal-backdrop">
          <form className="ve-modal" onSubmit={handleSubmitReport} style={{ display: 'grid', gap: 14 }}>
            <h3 style={{ margin: 0 }}>Report &amp; Block {partner?.name} ({partner?.code})</h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted)' }}>
              Submitting a report sends an immediate snapshot to the Moderator Queue and clears your session.
            </p>
            <label className="ve-field">
              <span>Reason</span>
              <select value={reportReason} onChange={(e) => setReportReason(e.target.value)}>
                <option>Harassment or abusive language</option>
                <option>Spam, scam, or promotional links</option>
                <option>Unsolicited explicit / NSFW content</option>
                <option>Sharing personal info / doxxing</option>
              </select>
            </label>
            <label className="ve-field">
              <span>Additional Details (optional)</span>
              <textarea rows={3} value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} placeholder="Describe what happened..." />
            </label>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => setShowReportModal(false)}>Cancel</button>
              <button type="submit" className="ve-btn ve-btn-danger ve-btn-sm">Submit Report &amp; Block</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
