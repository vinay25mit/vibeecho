import { useEffect, useState } from 'react';
import {
  Crown,
  LogOut,
  MessageCircle,
  Moon,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import AuthAndAgeGate from './components/AuthAndAgeGate';
import RandomChatPage from './pages/RandomChatPage';
import RoomsAndHubsPage from './pages/RoomsAndHubsPage';
import FriendsAndProfilePage from './pages/FriendsAndProfilePage';
import ModeratorPortalPage from './pages/ModeratorPortalPage';
import AdminPortalPage from './pages/AdminPortalPage';
import { getCurrentUser, getSettings, logout } from './services/dataStore';

function readHashState() {
  const hash = window.location.hash || '#random';
  if (hash.startsWith('#room/')) {
    return { page: 'rooms', roomCode: hash.slice('#room/'.length).replace(/\D/g, '').slice(0, 6) };
  }
  const clean = hash.replace('#', '') || 'random';
  return { page: ['random', 'rooms', 'friends', 'moderator', 'admin', 'safety'].includes(clean) ? clean : 'random', roomCode: '' };
}

export default function App() {
  const [user, setUser] = useState(() => getCurrentUser());
  const [settings, setSettings] = useState(() => getSettings());
  const [theme, setTheme] = useState(() => localStorage.getItem('vibeecho_theme') || 'dark');
  const [route, setRoute] = useState(readHashState);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('vibeecho_theme', theme);
  }, [theme]);

  useEffect(() => {
    const onHash = () => setRoute(readHashState());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (page) => {
    window.location.hash = `#${page}`;
  };

  const openPrivateRoom = (code) => {
    window.location.hash = `#room/${code}`;
  };

  const isStaff = ['moderator', 'admin'].includes(user?.role);
  const isAdmin = user?.role === 'admin';

  return (
    <div className="ve-shell">
      {settings.announcement && (
        <div className="ve-announce">{settings.announcement}</div>
      )}

      <header className="ve-navbar">
        <div className="ve-nav-inner">
          <button type="button" className="ve-brand" onClick={() => navigate('random')}>
            <span className="ve-brand-badge"><Sparkles size={19} /></span>
            <span>
              VibeEcho
              <span className="ve-mono" style={{ display: 'block', fontSize: '0.72rem' }}>Zero-DB Ephemeral Chat</span>
            </span>
          </button>

          {user && (
            <nav className="ve-nav-tabs" aria-label="Main navigation">
              <button type="button" className={`ve-tab${route.page === 'random' ? ' active' : ''}`} onClick={() => navigate('random')}>
                <MessageCircle size={15} /> Random Chat
              </button>
              <button type="button" className={`ve-tab${route.page === 'rooms' ? ' active' : ''}`} onClick={() => navigate('rooms')}>
                <Users size={15} /> Rooms &amp; Hubs
              </button>
              <button type="button" className={`ve-tab${route.page === 'friends' ? ' active' : ''}`} onClick={() => navigate('friends')}>
                <UserCheck size={15} /> Friends &amp; ID
              </button>
              {isStaff && (
                <button type="button" className={`ve-tab mod${route.page === 'moderator' ? ' active' : ''}`} onClick={() => navigate('moderator')}>
                  <Shield size={15} /> Moderator
                </button>
              )}
              {isAdmin && (
                <button type="button" className={`ve-tab${route.page === 'admin' ? ' active' : ''}`} onClick={() => navigate('admin')}>
                  <Crown size={15} /> Admin
                </button>
              )}
              <button type="button" className={`ve-tab${route.page === 'safety' ? ' active' : ''}`} onClick={() => navigate('safety')}>
                <ShieldCheck size={15} /> Safety
              </button>
            </nav>
          )}

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button
              type="button"
              className="ve-btn ve-btn-outline ve-btn-sm"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title="Toggle Obsidian Dark / Pearl Light"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            {user && (
              <>
                <span className="ve-badge user">{user.code}</span>
                <button
                  type="button"
                  className="ve-btn ve-btn-outline ve-btn-sm"
                  onClick={() => { logout(); setUser(null); navigate('random'); }}
                >
                  <LogOut size={14} /> Exit
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="ve-main">
        {!user ? (
          <AuthAndAgeGate settings={settings} onAuthenticated={(u) => { setUser(u); navigate('random'); }} />
        ) : route.page === 'rooms' ? (
          <RoomsAndHubsPage user={user} settings={settings} initialRoomCode={route.roomCode} />
        ) : route.page === 'friends' ? (
          <FriendsAndProfilePage user={user} onUserUpdated={setUser} onOpenPrivateRoom={openPrivateRoom} />
        ) : route.page === 'moderator' ? (
          <ModeratorPortalPage user={user} onSettingsUpdated={setSettings} />
        ) : route.page === 'admin' ? (
          <AdminPortalPage user={user} onSettingsUpdated={setSettings} />
        ) : route.page === 'safety' ? (
          <div className="ve-card" style={{ display: 'grid', gap: 12 }}>
            <h2 style={{ margin: 0 }}>VibeEcho Community Safety &amp; Zero-Database Privacy</h2>
            <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.75, color: 'var(--text-soft)' }}>
              <li><strong>Zero Database / Zero Stored History:</strong> Chats stream ephemerally via secure MQTT WebSockets (<code>retain: false</code>) and browser RAM — nothing is saved on any database.</li>
              <li><strong>Always-Guest Privacy (`$0` Forever):</strong> Enter without signup or personal info with a temporary anonymous <code>VE-XXXX</code> ID.</li>
              <li><strong>Text-First + Mutual-Consent Calls Only:</strong> Voice or video calls never activate unless both strangers explicitly accept.</li>
              <li><strong>Blurred Ephemeral Media:</strong> Shared photos arrive blurred until you tap to reveal, and ephemeral voice/photo clips disappear on skip or exit.</li>
              <li><strong>Auto-Mod + Instant Report &amp; Block:</strong> Automated link, spam &amp; phone blocking plus live Moderator &amp; Admin oversight.</li>
            </ul>
          </div>
        ) : (
          <RandomChatPage user={user} settings={settings} onUserUpdated={setUser} onOpenPrivateRoom={openPrivateRoom} />
        )}
      </main>
    </div>
  );
}
