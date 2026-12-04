import { useState } from 'react';
import { CheckCircle2, Lock, MessageSquareWarning, Send, Shield, Trash2, Unlock } from 'lucide-react';
import {
  deleteRoomMessage,
  getRoomMessages,
  getSettings,
  listModLogs,
  listReports,
  listRooms,
  postModeratorNotice,
  resolveReport,
  updateRoomModeration,
  updateSettings,
} from '../services/dataStore';

export default function ModeratorPortalPage({ user, onSettingsUpdated }) {
  const [subTab, setSubTab] = useState('reports'); // 'reports' | 'rooms' | 'automod' | 'logs'
  const [reports, setReports] = useState(() => listReports());
  const [rooms, setRooms] = useState(() => listRooms({ includePrivate: true }));
  const [selectedRoomId, setSelectedRoomId] = useState(() => listRooms({ includePrivate: false })[0]?.id || 'room-hinglish');
  const [roomMessages, setRoomMessages] = useState(() => getRoomMessages(listRooms({ includePrivate: false })[0]?.id || 'room-hinglish'));
  const [modNoticeText, setModNoticeText] = useState('');
  const [settings, setSettings] = useState(() => getSettings());
  const [newWord, setNewWord] = useState('');
  const [logs, setLogs] = useState(() => listModLogs());
  const [feedback, setFeedback] = useState('');

  if (!['moderator', 'admin'].includes(user?.role)) {
    return (
      <div className="ve-card">
        <div className="ve-alert error">Access Denied: Moderator or Admin role required.</div>
      </div>
    );
  }

  const refreshAll = (nextRoomId = selectedRoomId) => {
    setReports(listReports());
    setRooms(listRooms({ includePrivate: true }));
    setRoomMessages(getRoomMessages(nextRoomId));
    setLogs(listModLogs());
    const nextSettings = getSettings();
    setSettings(nextSettings);
    onSettingsUpdated?.(nextSettings);
  };

  const handleResolve = (reportId, action) => {
    resolveReport(reportId, action, `Actioned via Moderator Portal (${action})`);
    setFeedback(`Report resolved (${action}).`);
    refreshAll();
  };

  const handleToggleLock = (room) => {
    updateRoomModeration(room.id, { locked: !room.locked });
    setFeedback(`${room.name} is now ${!room.locked ? 'LOCKED' : 'UNLOCKED'}.`);
    refreshAll();
  };

  const handleSendNotice = (e) => {
    e.preventDefault();
    if (!modNoticeText.trim()) return;
    postModeratorNotice(selectedRoomId, modNoticeText);
    setModNoticeText('');
    setFeedback('Posted pinned moderator notice to room.');
    refreshAll();
  };

  const handleAutoModSave = (nextAutoMod) => {
    const updated = updateSettings({ autoMod: nextAutoMod });
    setSettings(updated);
    onSettingsUpdated?.(updated);
    setFeedback('Auto-Moderation rules updated.');
    setLogs(listModLogs());
  };

  const pendingCount = reports.filter((r) => r.status === 'pending').length;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="ve-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Shield size={22} color="var(--teal)" />
            <h2 style={{ margin: 0 }}>Moderator Safety Portal</h2>
            <span className="ve-badge moderator">{pendingCount} Pending Reports</span>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--muted)' }}>
            Review user-submitted transcripts, mute/ban offenders, monitor live public rooms &amp; manage auto-mod rules.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[
            ['reports', `Reports (${pendingCount})`],
            ['rooms', 'Live Room Monitor'],
            ['automod', 'Auto-Mod Rules'],
            ['logs', 'Audit Log'],
          ].map(([id, label]) => (
            <button key={id} type="button" className={`ve-tab mod${subTab === id ? ' active' : ''}`} onClick={() => setSubTab(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && <div className="ve-alert success"><CheckCircle2 size={16} /> {feedback}</div>}

      {subTab === 'reports' && (
        <div style={{ display: 'grid', gap: 12 }}>
          {reports.map((rep) => (
            <div key={rep.id} className="ve-card" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong>{rep.reportedUserName}</strong> <span className="ve-mono">({rep.reportedUserCode})</span>
                  <span className="ve-mono" style={{ marginLeft: 8 }}>reported by {rep.reporterName} ({rep.reporterCode})</span>
                </div>
                <span className={`ve-badge ${rep.status === 'pending' ? 'admin' : 'moderator'}`}>
                  {rep.status === 'pending' ? 'PENDING REVIEW' : `RESOLVED: ${rep.resolution}`}
                </span>
              </div>
              <div style={{ fontSize: '0.88rem' }}>
                <strong>Reason:</strong> {rep.reason} {rep.details ? `— ${rep.details}` : ''}
              </div>
              {rep.transcript?.length > 0 && (
                <div style={{ padding: 10, borderRadius: 12, background: 'var(--surface-soft)', fontSize: '0.82rem', display: 'grid', gap: 4 }}>
                  <div className="ve-mono">Captured Chat Transcript:</div>
                  {rep.transcript.map((line, i) => (
                    <div key={i}><strong>{line.senderName} ({line.senderCode}):</strong> {line.text}</div>
                  ))}
                </div>
              )}
              {rep.status === 'pending' && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => handleResolve(rep.id, 'warn')}>Warn</button>
                  <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => handleResolve(rep.id, 'mute15')}>Mute 15m</button>
                  <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => handleResolve(rep.id, 'mute60')}>Mute 1h</button>
                  <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => handleResolve(rep.id, 'mute1440')}>Mute 24h</button>
                  <button type="button" className="ve-btn ve-btn-danger ve-btn-sm" onClick={() => handleResolve(rep.id, 'ban')}>Ban User</button>
                  <button type="button" className="ve-btn ve-btn-teal ve-btn-sm" onClick={() => handleResolve(rep.id, 'dismiss')}>Dismiss</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {subTab === 'rooms' && (
        <div className="ve-card" style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <label className="ve-field" style={{ minWidth: 260 }}>
              <span>Inspect Room</span>
              <select
                value={selectedRoomId}
                onChange={(e) => {
                  setSelectedRoomId(e.target.value);
                  setRoomMessages(getRoomMessages(e.target.value));
                }}
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>{r.name} {r.isPrivate ? `(#${r.code})` : `(${r.category})`} {r.locked ? '[LOCKED]' : ''}</option>
                ))}
              </select>
            </label>
            {(() => {
              const target = rooms.find((r) => r.id === selectedRoomId);
              if (!target) return null;
              return (
                <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => handleToggleLock(target)}>
                  {target.locked ? <Unlock size={14} /> : <Lock size={14} />}
                  {target.locked ? 'Unlock Room' : 'Lock Room'}
                </button>
              );
            })()}
          </div>

          <form onSubmit={handleSendNotice} style={{ display: 'flex', gap: 8 }}>
            <input
              value={modNoticeText}
              onChange={(e) => setModNoticeText(e.target.value)}
              placeholder="Broadcast an official Moderator Notice to this room…"
              style={{ flex: 1, padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }}
            />
            <button type="submit" className="ve-btn ve-btn-teal ve-btn-sm"><Send size={14} /> Post Notice</button>
          </form>

          <div style={{ display: 'grid', gap: 8, maxHeight: 360, overflow: 'auto' }}>
            {roomMessages.length === 0 ? (
              <div className="ve-mono">No messages in this room yet.</div>
            ) : (
              roomMessages.map((m) => (
                <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: 12, background: 'var(--surface-soft)' }}>
                  <div>
                    <strong>{m.senderName} ({m.senderCode}):</strong> <span>{m.text}</span>
                  </div>
                  <button
                    type="button"
                    className="ve-btn ve-btn-danger ve-btn-sm"
                    onClick={() => { deleteRoomMessage(selectedRoomId, m.id); refreshAll(); }}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === 'automod' && (
        <div className="ve-card" style={{ display: 'grid', gap: 14 }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageSquareWarning size={18} color="var(--coral)" /> Automated Safety &amp; Anti-Spam Filters
          </h3>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={settings.autoMod.enabled}
                onChange={(e) => handleAutoModSave({ ...settings.autoMod, enabled: e.target.checked })}
              />
              Auto-Moderation Enabled
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={settings.autoMod.blockLinks}
                onChange={(e) => handleAutoModSave({ ...settings.autoMod, blockLinks: e.target.checked })}
              />
              Block External URLs / Links
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={settings.autoMod.blockPhoneNumbers}
                onChange={(e) => handleAutoModSave({ ...settings.autoMod, blockPhoneNumbers: e.target.checked })}
              />
              Block Phone / WhatsApp Numbers
            </label>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = newWord.trim().toLowerCase();
              if (!clean) return;
              const nextWords = [...new Set([...(settings.autoMod.blockedWords || []), clean])];
              setNewWord('');
              handleAutoModSave({ ...settings.autoMod, blockedWords: nextWords });
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              placeholder="Add blocked word or phrase…"
              style={{ flex: 1, padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }}
            />
            <button type="submit" className="ve-btn ve-btn-coral ve-btn-sm">Add Keyword</button>
          </form>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {(settings.autoMod.blockedWords || []).map((word) => (
              <span key={word} className="ve-tag" style={{ gap: 8 }}>
                {word}
                <button
                  type="button"
                  onClick={() => handleAutoModSave({ ...settings.autoMod, blockedWords: settings.autoMod.blockedWords.filter((w) => w !== word) })}
                  style={{ border: 'none', background: 'transparent', color: '#f87171', padding: 0, fontWeight: 800 }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {subTab === 'logs' && (
        <div className="ve-card" style={{ display: 'grid', gap: 8 }}>
          <h3 style={{ margin: 0 }}>Moderation Audit Log ({logs.length})</h3>
          {logs.map((entry) => (
            <div key={entry.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '9px 12px', borderRadius: 10, background: 'var(--surface-soft)' }}>
              <div>
                <span className="ve-badge moderator" style={{ marginRight: 8 }}>{entry.action}</span>
                <strong>{entry.targetLabel}</strong>
                {entry.notes && <span className="ve-mono" style={{ marginLeft: 8 }}>· {entry.notes}</span>}
              </div>
              <span className="ve-mono">{entry.actorName} ({entry.actorRole})</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
