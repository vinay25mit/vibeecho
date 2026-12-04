import { useState } from 'react';
import { Copy, KeyRound, Save, ShieldCheck, Trash2, Unlock, UserCheck } from 'lucide-react';
import { INTEREST_TAGS, LANGUAGES } from '../data/seedData';
import { createPrivateRoom, removeFriend, unblockUser, updateProfile, upgradeGuestAccount } from '../services/dataStore';

export default function FriendsAndProfilePage({ user, onUserUpdated, onOpenPrivateRoom }) {
  const [name, setName] = useState(user.name || '');
  const [bio, setBio] = useState(user.bio || '');
  const [language, setLanguage] = useState(user.language || 'Hindi / Hinglish');
  const [interests, setInterests] = useState(user.interests || []);
  const [upgradeEmail, setUpgradeEmail] = useState('');
  const [upgradePass, setUpgradePass] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleSaveProfile = (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const updated = updateProfile({ name, bio, language, interests });
      onUserUpdated(updated);
      setMsg('Profile updated!');
    } catch (error) {
      setErr(error?.message || 'Could not update profile.');
    }
  };

  const handleUpgrade = (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const updated = upgradeGuestAccount({ name, email: upgradeEmail, password: upgradePass });
      onUserUpdated(updated);
      setUpgradeEmail('');
      setUpgradePass('');
      setMsg('Guest identity upgraded to permanent Member account!');
    } catch (error) {
      setErr(error?.message || 'Upgrade failed.');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="ve-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 style={{ margin: 0 }}>{user.name}</h2>
            <span className={`ve-badge ${user.role}`}>{user.role}</span>
            <span className="ve-badge moderator">{user.code}</span>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--muted)' }}>
            {user.isGuest ? 'Anonymous Guest Session — share your VE-code or upgrade to email login below.' : user.email}
          </p>
        </div>
        <button
          type="button"
          className="ve-btn ve-btn-outline ve-btn-sm"
          onClick={() => { navigator.clipboard?.writeText(user.code); setMsg(`Copied identity code ${user.code}!`); }}
        >
          <Copy size={14} /> Copy {user.code}
        </button>
      </div>

      {msg && <div className="ve-alert success">{msg}</div>}
      {err && <div className="ve-alert error">{err}</div>}

      <div className="ve-grid-2">
        <form className="ve-card" onSubmit={handleSaveProfile} style={{ display: 'grid', gap: 12 }}>
          <h3 style={{ margin: 0 }}>Edit Profile &amp; Match Interests</h3>
          <label className="ve-field">
            <span>Display Nickname</span>
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="ve-field">
            <span>Short Bio (Anonymous)</span>
            <textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} />
          </label>
          <label className="ve-field">
            <span>Preferred Language</span>
            <select value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.filter((l) => l !== 'All Languages').map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {INTEREST_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`ve-tag${interests.includes(tag) ? ' active' : ''}`}
                onClick={() => setInterests((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag].slice(0, 8)))}
              >
                #{tag}
              </button>
            ))}
          </div>
          <button type="submit" className="ve-btn ve-btn-coral ve-btn-sm"><Save size={15} /> Save Profile</button>
        </form>

        <div style={{ display: 'grid', gap: 16 }}>
          <div className="ve-card" style={{ display: 'grid', gap: 10 }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <UserCheck size={17} color="var(--teal)" /> Saved VibeFriends ({(user.friends || []).length})
            </h3>
            {!(user.friends || []).length ? (
              <div className="ve-mono">Save people you vibe with during 1-on-1 chats to reconnect anytime via 6-digit rooms.</div>
            ) : (
              user.friends.map((f) => (
                <div key={f.code} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 10, borderRadius: 12, background: 'var(--surface-soft)' }}>
                  <div>
                    <strong>{f.name}</strong> <span className="ve-mono">({f.code})</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="ve-btn ve-btn-teal ve-btn-sm"
                      onClick={() => {
                        const room = createPrivateRoom({ name: `${user.name} & ${f.name}` });
                        onOpenPrivateRoom(room.code);
                      }}
                    >
                      <KeyRound size={13} /> Private Room
                    </button>
                    <button
                      type="button"
                      className="ve-btn ve-btn-danger ve-btn-sm"
                      onClick={() => onUserUpdated(removeFriend(f.code))}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="ve-card" style={{ display: 'grid', gap: 10 }}>
            <h3 style={{ margin: 0 }}>Blocked Users ({(user.blockedIds || []).length})</h3>
            {!(user.blockedIds || []).length ? (
              <div className="ve-mono">No blocked users.</div>
            ) : (
              user.blockedIds.map((code) => (
                <div key={code} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', borderRadius: 10, background: 'var(--surface-soft)' }}>
                  <span className="ve-mono">{code}</span>
                  <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => onUserUpdated(unblockUser(code))}>
                    <Unlock size={13} /> Unblock
                  </button>
                </div>
              ))
            )}
          </div>

          {user.isGuest && (
            <form className="ve-card" onSubmit={handleUpgrade} style={{ display: 'grid', gap: 10 }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={17} color="var(--coral)" /> Save Account with Email &amp; Password
              </h3>
              <input type="email" value={upgradeEmail} onChange={(e) => setUpgradeEmail(e.target.value)} placeholder="Email address" required style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }} />
              <input type="password" value={upgradePass} onChange={(e) => setUpgradePass(e.target.value)} placeholder="Password (6+ chars)" required style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }} />
              <button type="submit" className="ve-btn ve-btn-coral ve-btn-sm">Upgrade Guest to Member</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
