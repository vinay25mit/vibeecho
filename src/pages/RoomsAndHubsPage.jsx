import { useEffect, useRef, useState } from 'react';
import { Copy, CornerUpLeft, KeyRound, Lock, Plus, Send, ShieldAlert, Smile, Trash2, Users, X } from 'lucide-react';
import { IDOL_BIRTHDAYS, KPOP_QUIZ_QUESTIONS, LANGUAGES, QUICK_REACTIONS, STICKER_PACK } from '../data/seedData';
import {
  appendEphemeralRoomMessage,
  createPrivateRoom,
  createPublicRoom,
  deleteEphemeralRoomMessage,
  deleteRoomMessage,
  getRoomMessages,
  joinRoomByCode,
  listRooms,
  postRoomMessage,
  submitReport,
  toggleEphemeralReaction,
} from '../services/dataStore';
import { createRealtimeClient } from '../services/realtimeAdapter';

export default function RoomsAndHubsPage({ user, settings, initialRoomCode = '' }) {
  const [tabId] = useState(() => `rtab-${Math.random().toString(36).slice(2, 8)}`);
  const [rooms, setRooms] = useState(() => listRooms({ includePrivate: true }));
  const [groupFilter, setGroupFilter] = useState('all'); // 'all' | 'city' | 'language' | 'fandom' | 'private'
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [replyTarget, setReplyTarget] = useState(null);
  const [showStickers, setShowStickers] = useState(false);
  const [relayStatus, setRelayStatus] = useState('connecting');

  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [newPrivateName, setNewPrivateName] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newRoomForm, setNewRoomForm] = useState({ name: '', category: 'fandom', language: 'Hindi / Hinglish', description: '' });
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizMsg, setQuizMsg] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const recentRef = useRef([]);
  const rtRef = useRef(null);
  const streamEndRef = useRef(null);

  const refreshRooms = () => setRooms(listRooms({ includePrivate: true }));

  useEffect(() => {
    if (initialRoomCode) {
      try {
        const room = joinRoomByCode(initialRoomCode);
        setActiveRoom(room);
        setMessages(getRoomMessages(room.id));
        refreshRooms();
      } catch (err) {
        setError(err?.message || 'Could not join private room.');
      }
    }
  }, [initialRoomCode]);

  useEffect(() => {
    streamEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const channel = activeRoom ? `room-${activeRoom.id}` : 'lobby';
    const rt = createRealtimeClient(tabId, {
      channel,
      onStatusChange: (s) => setRelayStatus(s),
    });
    rtRef.current = rt;
    const unsub = rt.subscribe((evt) => {
      if (!activeRoom) return;
      if (evt.type === 'ROOM_MSG' && evt.payload.roomId === activeRoom.id) {
        if (evt.payload.message) {
          setMessages([...appendEphemeralRoomMessage(activeRoom.id, evt.payload.message)]);
        } else {
          setMessages([...getRoomMessages(activeRoom.id)]);
        }
      } else if (evt.type === 'ROOM_REACT' && evt.payload.roomId === activeRoom.id) {
        const updated = toggleEphemeralReaction(activeRoom.id, evt.payload.messageId, evt.payload.emoji, evt.payload.userCode);
        setMessages([...updated]);
      } else if (evt.type === 'ROOM_DELETE' && evt.payload.roomId === activeRoom.id) {
        setMessages([...deleteEphemeralRoomMessage(activeRoom.id, evt.payload.messageId)]);
      }
    });
    return () => { unsub(); rt.close(); };
  }, [tabId, activeRoom]);

  const enterRoom = (room) => {
    setError('');
    setNotice('');
    setReplyTarget(null);
    setShowStickers(false);
    setActiveRoom(room);
    setMessages([...getRoomMessages(room.id)]);
  };

  const handleJoinCode = (e) => {
    e.preventDefault();
    setError('');
    try {
      const room = joinRoomByCode(joinCode);
      refreshRooms();
      enterRoom(room);
    } catch (err) {
      setError(err?.message || 'Enter a valid 6-digit code.');
    }
  };

  const handleCreatePrivate = () => {
    setError('');
    try {
      const room = createPrivateRoom({ name: newPrivateName || `${user.name}'s Lounge` });
      setNewPrivateName('');
      refreshRooms();
      enterRoom(room);
      setNotice(`Created ephemeral private room #${room.code}. Zero messages saved on any server!`);
    } catch (err) {
      setError(err?.message || 'Could not create private room.');
    }
  };

  const handleCreatePublic = (e) => {
    e.preventDefault();
    setError('');
    try {
      const created = createPublicRoom(newRoomForm);
      setShowCreateModal(false);
      setNewRoomForm({ name: '', category: 'fandom', language: 'Hindi / Hinglish', description: '' });
      refreshRooms();
      enterRoom(created);
    } catch (err) {
      setError(err?.message || 'Could not create room.');
    }
  };

  const handleSendRoomMsg = (e, sticker = null) => {
    if (e) e.preventDefault();
    if (!activeRoom) return;
    setError('');
    try {
      const msgText = sticker ? `${sticker.emoji} ${sticker.label}` : text;
      const msg = postRoomMessage(activeRoom.id, msgText, recentRef.current, null, {
        persist: settings?.zeroDatabaseMode === false,
        kind: sticker ? 'sticker' : 'text',
        sticker,
        replyTo: replyTarget ? { id: replyTarget.id, senderName: replyTarget.senderName, text: replyTarget.text } : null,
      });
      recentRef.current.push(Date.now());
      if (!sticker) setText('');
      setReplyTarget(null);
      setShowStickers(false);
      setMessages([...getRoomMessages(activeRoom.id)]);
      rtRef.current?.publish('ROOM_MSG', { roomId: activeRoom.id, message: msg });
    } catch (err) {
      setError(err?.message || 'Message blocked.');
    }
  };

  const handleReactRoom = (messageId, emoji) => {
    if (!activeRoom) return;
    const updated = toggleEphemeralReaction(activeRoom.id, messageId, emoji, user.code);
    setMessages([...updated]);
    rtRef.current?.publish('ROOM_REACT', { roomId: activeRoom.id, messageId, emoji, userCode: user.code });
  };

  const isStaff = ['moderator', 'admin'].includes(user?.role);
  const filteredRooms = rooms.filter((r) => {
    if (groupFilter === 'all') return !r.isPrivate;
    if (groupFilter === 'private') return r.isPrivate;
    return r.category === groupFilter;
  });

  if (activeRoom) {
    const kpopQ = KPOP_QUIZ_QUESTIONS[quizIdx % KPOP_QUIZ_QUESTIONS.length];
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <div className="ve-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0 }}>{activeRoom.name}</h2>
              {activeRoom.isPrivate && <span className="ve-badge moderator">Private Code: #{activeRoom.code}</span>}
              {activeRoom.locked && <span className="ve-badge admin"><Lock size={12} /> Locked</span>}
              <span className="ve-badge user">{relayStatus === 'global' ? 'Global MQTT Live · Zero DB' : 'Local Multi-Tab'}</span>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--muted)' }}>{activeRoom.description}</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {activeRoom.code && (
              <button
                type="button"
                className="ve-btn ve-btn-teal ve-btn-sm"
                onClick={() => {
                  const link = `${window.location.origin}/#room/${activeRoom.code}`;
                  navigator.clipboard?.writeText(link);
                  setNotice(`Copied invite link (#${activeRoom.code})! Anyone worldwide can open it in Guest mode.`);
                }}
              >
                <Copy size={14} /> Copy Invite Link
              </button>
            )}
            <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => setActiveRoom(null)}>
              All Rooms
            </button>
          </div>
        </div>

        {notice && <div className="ve-alert success">{notice}</div>}
        {error && <div className="ve-alert error"><ShieldAlert size={16} /> {error}</div>}

        <div className={activeRoom.isKpopHub ? 've-chat-wrap' : ''} style={{ display: 'grid', gap: 16 }}>
          <div className="ve-card" style={{ display: 'grid', gap: 12 }}>
            <div className="ve-chat-stream">
              {messages.length === 0 && (
                <div className="ve-msg system">Ephemeral Zero-DB Room — say hello in {activeRoom.name}!</div>
              )}
              {messages.map((m) => {
                if (user?.blockedIds?.includes(m.senderCode)) return null;
                const isSelf = m.senderId === user.id;
                const cls = m.kind === 'system' ? 'system' : m.kind === 'mod-notice' ? 'mod-notice' : isSelf ? 'self' : 'other';
                return (
                  <div key={m.id} className={`ve-msg ${cls}`}>
                    {m.kind !== 'system' && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 3, fontSize: '0.74rem' }}>
                        <strong>
                          {m.senderName} ({m.senderCode}) {m.senderRole !== 'user' ? `[${m.senderRole.toUpperCase()}]` : ''}
                        </strong>
                        {!isSelf && (m.kind === 'text' || m.kind === 'sticker') && (
                          <span style={{ display: 'inline-flex', gap: 6 }}>
                            <button
                              type="button"
                              onClick={() => {
                                submitReport({
                                  reportedUserId: m.senderId,
                                  reportedUserCode: m.senderCode,
                                  reportedUserName: m.senderName,
                                  roomId: activeRoom.id,
                                  reason: 'Flagged room message',
                                  transcript: [m],
                                });
                                setNotice(`Reported message from ${m.senderName} to moderators.`);
                              }}
                              style={{ border: 'none', background: 'transparent', color: 'inherit', opacity: 0.75, padding: 0, fontSize: '0.72rem' }}
                            >
                              Report
                            </button>
                            {isStaff && (
                              <button
                                type="button"
                                onClick={() => {
                                  deleteRoomMessage(activeRoom.id, m.id);
                                  const next = deleteEphemeralRoomMessage(activeRoom.id, m.id);
                                  setMessages([...next]);
                                  rtRef.current?.publish('ROOM_DELETE', { roomId: activeRoom.id, messageId: m.id });
                                }}
                                style={{ border: 'none', background: 'transparent', color: '#f87171', padding: 0 }}
                                title="Delete message (Mod)"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </span>
                        )}
                      </div>
                    )}
                    {m.replyTo && (
                      <div className="ve-quote-preview">
                        Replying to <strong>{m.replyTo.senderName}</strong>: {String(m.replyTo.text).slice(0, 70)}
                      </div>
                    )}
                    {m.kind === 'sticker' && m.sticker ? (
                      <div className="ve-sticker-bubble" style={{ background: m.sticker.bg }}>
                        <span style={{ fontSize: '1.45rem' }}>{m.sticker.emoji}</span>
                        <span>{m.sticker.label}</span>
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
                              onClick={() => handleReactRoom(m.id, em)}
                              style={{ opacity: voters.length ? 1 : 0.62, borderColor: voters.includes(user.code) ? 'var(--teal)' : undefined }}
                            >
                              {em}{voters.length ? ` ${voters.length}` : ''}
                            </button>
                          );
                        })}
                        <button type="button" className="ve-reaction-pill" onClick={() => setReplyTarget(m)}>
                          <CornerUpLeft size={11} /> Reply
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={streamEndRef} />
            </div>

            {replyTarget && (
              <div className="ve-alert info" style={{ padding: '7px 12px', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.8rem' }}>Replying to <strong>{replyTarget.senderName}</strong>: {String(replyTarget.text).slice(0, 60)}</span>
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
                    onClick={() => handleSendRoomMsg(null, st)}
                  >
                    <span style={{ fontSize: '1.35rem' }}>{st.emoji}</span>
                    <span>{st.label}</span>
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSendRoomMsg} style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" disabled={activeRoom.locked && !isStaff} onClick={() => setShowStickers((s) => !s)} title="Stickers">
                <Smile size={16} />
              </button>
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={activeRoom.locked && !isStaff}
                placeholder={activeRoom.locked && !isStaff ? 'Room is locked by moderators' : `Message ${activeRoom.name}… (ephemeral, zero DB stored)`}
                style={{ flex: 1, padding: '11px 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }}
              />
              <button type="submit" className="ve-btn ve-btn-coral" disabled={!text.trim() || (activeRoom.locked && !isStaff)}>
                <Send size={16} /> Send
              </button>
            </form>
          </div>

          {activeRoom.isKpopHub && (
            <div className="ve-card" style={{ display: 'grid', gap: 12 }}>
              <h3 style={{ margin: 0, fontSize: '1rem' }}>K-Pop Fandom Quiz &amp; Birthdays</h3>
              <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>Score: {quizScore} · Q{(quizIdx % KPOP_QUIZ_QUESTIONS.length) + 1}</div>
              <div style={{ fontSize: '0.86rem' }}>{kpopQ.q}</div>
              <div style={{ display: 'grid', gap: 6 }}>
                {kpopQ.options.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    className="ve-btn ve-btn-outline ve-btn-sm"
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => {
                      if (idx === kpopQ.answer) {
                        setQuizScore((s) => s + 1);
                        setQuizMsg('Correct! 💜');
                      } else {
                        setQuizMsg(`Answer: ${kpopQ.options[kpopQ.answer]}`);
                      }
                      setQuizIdx((i) => i + 1);
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {quizMsg && <div className="ve-mono">{quizMsg}</div>}
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--muted)', marginBottom: 6 }}>Upcoming Idol Birthdays</div>
                {IDOL_BIRTHDAYS.slice(0, 4).map((b) => (
                  <div key={b.idol} className="ve-mono" style={{ marginBottom: 4 }}>{b.day} {b.month} — {b.idol}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="ve-grid-2">
        <div className="ve-card" style={{ display: 'grid', gap: 12 }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={18} color="var(--coral)" /> Private 6-Digit Invite Rooms
          </h3>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--muted)' }}>
            Create an invite-only 6-digit code to chat live across devices worldwide — zero server database, zero logs stored.
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              value={newPrivateName}
              onChange={(e) => setNewPrivateName(e.target.value)}
              placeholder="Optional room title…"
              style={{ flex: 1, padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }}
            />
            <button type="button" className="ve-btn ve-btn-coral ve-btn-sm" onClick={handleCreatePrivate}>
              Create 6-Digit Room
            </button>
          </div>
          <form onSubmit={handleJoinCode} style={{ display: 'flex', gap: 8 }}>
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Enter 6-digit code (e.g. 482910)"
              maxLength={6}
              style={{ flex: 1, padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }}
            />
            <button type="submit" className="ve-btn ve-btn-teal ve-btn-sm">Join Code</button>
          </form>
        </div>

        <div className="ve-card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={18} color="var(--teal)" /> City, Language &amp; Fandom Hubs
            </h3>
            <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => setShowCreateModal(true)}>
              <Plus size={14} /> New Public Room
            </button>
          </div>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--muted)' }}>
            Explore 18+ moderated ephemeral spaces for Indian cities, Hinglish hangouts, Spoken English practice, K-Pop &amp; Exam breaks.
          </p>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            {[
              ['all', 'All Public Hubs'],
              ['city', 'Cities'],
              ['language', 'Languages'],
              ['fandom', 'Fandoms & Topics'],
              ['private', 'My Private Rooms'],
            ].map(([id, label]) => (
              <button key={id} type="button" className={`ve-tag${groupFilter === id ? ' active' : ''}`} onClick={() => setGroupFilter(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <div className="ve-alert error">{error}</div>}

      <div className="ve-grid-3">
        {filteredRooms.map((room) => (
          <div key={room.id} className="ve-card" style={{ padding: 16, display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <strong style={{ fontSize: '1rem' }}>{room.name}</strong>
              <span className="ve-badge user">{room.isPrivate ? `#${room.code}` : room.category}</span>
            </div>
            <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--muted)' }}>{room.description}</p>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
              <span className="ve-mono">{room.language} · {room.onlineHint || 1} active</span>
              <button type="button" className="ve-btn ve-btn-coral ve-btn-sm" onClick={() => enterRoom(room)}>
                Join Room
              </button>
            </div>
          </div>
        ))}
      </div>

      {showCreateModal && (
        <div className="ve-modal-backdrop">
          <form className="ve-modal" onSubmit={handleCreatePublic} style={{ display: 'grid', gap: 12 }}>
            <h3 style={{ margin: 0 }}>Create Public Room</h3>
            <label className="ve-field">
              <span>Room Name</span>
              <input value={newRoomForm.name} onChange={(e) => setNewRoomForm((f) => ({ ...f, name: e.target.value }))} required />
            </label>
            <div className="ve-grid-2">
              <label className="ve-field">
                <span>Category</span>
                <select value={newRoomForm.category} onChange={(e) => setNewRoomForm((f) => ({ ...f, category: e.target.value }))}>
                  <option value="city">City Room</option>
                  <option value="language">Language Hub</option>
                  <option value="fandom">Fandom &amp; Topic</option>
                </select>
              </label>
              <label className="ve-field">
                <span>Primary Language</span>
                <select value={newRoomForm.language} onChange={(e) => setNewRoomForm((f) => ({ ...f, language: e.target.value }))}>
                  {LANGUAGES.filter((l) => l !== 'All Languages').map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </label>
            </div>
            <label className="ve-field">
              <span>Description</span>
              <input value={newRoomForm.description} onChange={(e) => setNewRoomForm((f) => ({ ...f, description: e.target.value }))} />
            </label>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button type="submit" className="ve-btn ve-btn-coral ve-btn-sm">Create Room</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
