import { useState } from 'react';
import { Lock, ShieldCheck, Sparkles, UserPlus, Users } from 'lucide-react';
import { AGE_BRACKETS, INTEREST_TAGS, LANGUAGES, REGIONS, VIBE_FILTERS } from '../data/seedData';
import { enterAsGuest, loginWithEmail, registerAccount } from '../services/dataStore';

export default function AuthAndAgeGate({ settings, onAuthenticated }) {
  const [tab, setTab] = useState('guest'); // 'guest' | 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [language, setLanguage] = useState('Hindi / Hinglish');
  const [ageBracket, setAgeBracket] = useState('Any Age');
  const [vibe, setVibe] = useState('Any Vibe');
  const [region, setRegion] = useState('All India');
  const [interests, setInterests] = useState(['Hindi', 'Music', 'Late Night']);
  const [confirmed18, setConfirmed18] = useState(true);
  const [error, setError] = useState('');

  const toggleTag = (tag) => {
    setInterests((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 6)));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    try {
      let user;
      if (tab === 'guest') {
        user = enterAsGuest({ name, verified18Plus: confirmed18, language, ageBracket, vibe, region, interests });
      } else if (tab === 'login') {
        user = loginWithEmail({ email, password });
      } else {
        user = registerAccount({ name, email, password, verified18Plus: confirmed18, language, interests });
      }
      onAuthenticated(user);
    } catch (err) {
      setError(err?.message || 'Unable to sign in.');
    }
  };

  const quickLogin = (demoEmail, demoPass) => {
    setError('');
    try {
      const user = loginWithEmail({ email: demoEmail, password: demoPass });
      onAuthenticated(user);
    } catch (err) {
      setError(err?.message || 'Demo login failed.');
    }
  };

  return (
    <div style={{ maxWidth: 960, margin: '12px auto 0', display: 'grid', gap: 22 }}>
      <div className="ve-card" style={{ display: 'grid', gap: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <span className="ve-badge moderator" style={{ marginBottom: 8 }}>Always-Guest · Zero Database · ₹0 Forever</span>
            <h1 style={{ margin: 0, fontSize: '2rem' }}>Zero Chat Storage. Live Global Strangers &amp; Games.</h1>
            <p style={{ margin: '6px 0 0', color: 'var(--muted)', maxWidth: 640 }}>
              100% ephemeral anonymous 1-on-1 matching &amp; City/K-Pop rooms with live Vibe Match, Red Flag games,
              stickers, ephemeral voice/photo drops &amp; optional mutual-consent calls — no sign-up or database required.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => quickLogin('admin@vibeecho.app', 'Admin@123')}>
              Demo Admin
            </button>
            <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => quickLogin('mod@vibeecho.app', 'Mod@123')}>
              Demo Moderator
            </button>
            <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => quickLogin('user@vibeecho.app', 'User@123')}>
              Demo Member
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className={`ve-tab${tab === 'guest' ? ' active' : ''}`} onClick={() => { setTab('guest'); setError(''); }}>
            <Sparkles size={15} /> Always-Guest Mode (No Data Stored)
          </button>
          <button type="button" className={`ve-tab${tab === 'login' ? ' active' : ''}`} onClick={() => { setTab('login'); setError(''); }}>
            <Lock size={15} /> Staff / Mod / Admin Login
          </button>
          {settings?.allowPublicRegistration !== false && (
            <button type="button" className={`ve-tab${tab === 'register' ? ' active' : ''}`} onClick={() => { setTab('register'); setError(''); }}>
              <UserPlus size={15} /> Optional Local Account
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
          {tab !== 'login' && (
            <div className="ve-grid-2">
              <label className="ve-field">
                <span>Nickname (Shown Anonymously)</span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. NightOwl_Delhi" />
              </label>
              <label className="ve-field">
                <span>Preferred Language</span>
                <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                  {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </label>
            </div>
          )}

          {tab === 'guest' && (
            <div className="ve-grid-3">
              <label className="ve-field">
                <span>Age Bracket Filter (Free)</span>
                <select value={ageBracket} onChange={(e) => setAgeBracket(e.target.value)}>
                  {AGE_BRACKETS.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </label>
              <label className="ve-field">
                <span>Vibe / Intent (Free)</span>
                <select value={vibe} onChange={(e) => setVibe(e.target.value)}>
                  {VIBE_FILTERS.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </label>
              <label className="ve-field">
                <span>Region (Free)</span>
                <select value={region} onChange={(e) => setRegion(e.target.value)}>
                  {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </label>
            </div>
          )}

          {tab !== 'guest' && (
            <div className="ve-grid-2">
              <label className="ve-field">
                <span>Email Address</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
              </label>
              <label className="ve-field">
                <span>Password</span>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="6+ characters" required />
              </label>
            </div>
          )}

          {tab !== 'login' && (
            <div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--muted)', marginBottom: 8 }}>
                Pick up to 6 Interests for Smart Matching
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {INTEREST_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={`ve-tag${interests.includes(tag) ? ' active' : ''}`}
                    onClick={() => toggleTag(tag)}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab !== 'login' && settings?.require18Plus !== false && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 600 }}>
              <input type="checkbox" checked={confirmed18} onChange={(e) => setConfirmed18(e.target.checked)} />
              I confirm I am 18 years or older and agree to VibeEcho&apos;s zero-spam &amp; respectful chat rules.
            </label>
          )}

          {error && <div className="ve-alert error">{error}</div>}

          <button type="submit" className="ve-btn ve-btn-coral">
            {tab === 'guest' ? <Users size={17} /> : <ShieldCheck size={17} />}
            {tab === 'guest' ? 'Start Anonymous Guest Chat — Free Forever' : tab === 'login' ? 'Sign In' : 'Create Account & Enter'}
          </button>
        </form>
      </div>
    </div>
  );
}
