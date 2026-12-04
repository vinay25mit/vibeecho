import { useCallback, useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Crown, Database, Download, ExternalLink, Plus, RefreshCw, Trash2, Upload } from 'lucide-react';
import {
  createPublicRoom,
  createStaffUser,
  deleteRoom,
  exportDatabaseJson,
  getAnalyticsSummary,
  getSettings,
  importDatabaseJson,
  listRooms,
  listUsers,
  resetDatabaseToSeed,
  setUserRole,
  setUserSanction,
  updateRoomModeration,
  updateSettings,
} from '../services/dataStore';
import { fetchAnalyticsSnapshot } from '../services/analytics';

const TRAFFIC_SECTIONS = [
  { id: 'random', label: 'Random chat' },
  { id: 'rooms', label: 'Rooms' },
  { id: 'friends', label: 'Friends' },
  { id: 'moderator', label: 'Moderator' },
  { id: 'admin', label: 'Admin' },
  { id: 'safety', label: 'Safety' },
];

export default function AdminPortalPage({ user, onSettingsUpdated }) {
  const [tab, setTab] = useState('overview'); // 'overview' | 'users' | 'rooms' | 'system'
  const [stats, setStats] = useState(() => getAnalyticsSummary());
  const [traffic, setTraffic] = useState(null);
  const [trafficLoading, setTrafficLoading] = useState(true);
  const [users, setUsers] = useState(() => listUsers());
  const [rooms, setRooms] = useState(() => listRooms({ includePrivate: true }));
  const [settings, setSettings] = useState(() => getSettings());
  const [search, setSearch] = useState('');
  const [staffForm, setStaffForm] = useState({ name: '', email: '', password: '', role: 'moderator' });
  const [roomForm, setRoomForm] = useState({ name: '', category: 'city', language: 'Hindi / Hinglish', description: '' });
  const [announcementText, setAnnouncementText] = useState(() => getSettings().announcement || '');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadTraffic = useCallback(async () => {
    if (user?.role !== 'admin') {
      setTrafficLoading(false);
      return;
    }
    setTrafficLoading(true);
    try {
      setTraffic(await fetchAnalyticsSnapshot(TRAFFIC_SECTIONS.map((section) => section.id)));
    } catch {
      setTraffic({ totalVisits: 0, todayVisits: 0, yesterdayVisits: 0, sectionCounts: {}, online: false });
    } finally {
      setTrafficLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    loadTraffic();
    const timer = setInterval(loadTraffic, 60_000);
    return () => clearInterval(timer);
  }, [loadTraffic]);

  if (user?.role !== 'admin') {
    return (
      <div className="ve-card">
        <div className="ve-alert error">Access Denied: Administrator role required.</div>
      </div>
    );
  }

  const refresh = () => {
    setStats(getAnalyticsSummary());
    setUsers(listUsers());
    setRooms(listRooms({ includePrivate: true }));
    const nextSettings = getSettings();
    setSettings(nextSettings);
    setAnnouncementText(nextSettings.announcement || '');
    onSettingsUpdated?.(nextSettings);
  };

  const handleRoleChange = (targetId, nextRole) => {
    setError('');
    try {
      setUserRole(targetId, nextRole);
      setFeedback(`Updated role to ${nextRole}.`);
      refresh();
    } catch (err) {
      setError(err?.message || 'Role update failed.');
    }
  };

  const handleCreateStaff = (e) => {
    e.preventDefault();
    setError('');
    try {
      createStaffUser(staffForm);
      setStaffForm({ name: '', email: '', password: '', role: 'moderator' });
      setFeedback('Created new staff account.');
      refresh();
    } catch (err) {
      setError(err?.message || 'Could not create staff user.');
    }
  };

  const handleCreateRoom = (e) => {
    e.preventDefault();
    setError('');
    try {
      createPublicRoom(roomForm);
      setRoomForm({ name: '', category: 'city', language: 'Hindi / Hinglish', description: '' });
      setFeedback('Created new room.');
      refresh();
    } catch (err) {
      setError(err?.message || 'Could not create room.');
    }
  };

  const handleExportDb = () => {
    const json = exportDatabaseJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vibeecho-db-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Exported full VibeEcho JSON database backup.');
  };

  const handleImportDb = async (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setError('');
    try {
      const txt = await picked.text();
      importDatabaseJson(txt);
      refresh();
      setFeedback('Imported database backup successfully!');
    } catch (err) {
      setError(err?.message || 'Invalid JSON backup.');
    } finally {
      e.target.value = '';
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${u.name} ${u.email} ${u.code} ${u.role}`.toLowerCase().includes(q);
  });

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="ve-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Crown size={22} color="var(--coral)" />
            <h2 style={{ margin: 0 }}>Admin Command Portal</h2>
            <span className="ve-badge admin">Full Access</span>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--muted)' }}>
            Manage admins &amp; moderators, control global settings, broadcast banners, and export/plug-in external databases.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[
            ['overview', 'Analytics'],
            ['users', `Users & Roles (${users.length})`],
            ['rooms', `Rooms (${rooms.length})`],
            ['system', 'Settings & Database'],
          ].map(([id, label]) => (
            <button key={id} type="button" className={`ve-tab${tab === id ? ' active' : ''}`} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && <div className="ve-alert success"><CheckCircle2 size={16} /> {feedback}</div>}
      {error && <div className="ve-alert error">{error}</div>}

      {tab === 'overview' && (
        <>
        <div className="ve-card" style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h3 style={{ margin: 0 }}>Website traffic</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={loadTraffic} disabled={trafficLoading}>
                <RefreshCw size={14} /> {trafficLoading ? 'Loading…' : 'Refresh'}
              </button>
              <a className="ve-btn ve-btn-outline ve-btn-sm" href="https://analytics.google.com/analytics/web/#/a417547616p565964867/realtime/overview" target="_blank" rel="noreferrer">
                <BarChart3 size={14} /> GA4 live <ExternalLink size={12} />
              </a>
            </div>
          </div>
          <div className="ve-grid-4">
            <div className="ve-kpi"><span>Total visits</span><strong>{(traffic?.totalVisits || 0).toLocaleString()}</strong></div>
            <div className="ve-kpi"><span>Today</span><strong>{(traffic?.todayVisits || 0).toLocaleString()}</strong></div>
            <div className="ve-kpi"><span>Yesterday</span><strong>{(traffic?.yesterdayVisits || 0).toLocaleString()}</strong></div>
            <div className="ve-kpi"><span>Counter</span><strong style={{ fontSize: '1rem', color: traffic?.online ? 'var(--teal)' : 'var(--muted)' }}>
              {trafficLoading ? 'Loading…' : traffic?.online ? 'Online' : 'Local counts'}
            </strong></div>
          </div>
          <div className="ve-grid-3">
            {TRAFFIC_SECTIONS.map((section) => (
              <div className="ve-kpi" key={section.id}>
                <span>{section.label} views</span>
                <strong>{(traffic?.sectionCounts?.[section.id] || 0).toLocaleString()}</strong>
              </div>
            ))}
          </div>
        </div>
        <div className="ve-grid-4">
          <div className="ve-kpi"><span>Total Users</span><strong>{stats.totalUsers}</strong></div>
          <div className="ve-kpi"><span>Registered Members</span><strong>{stats.registeredUsers}</strong></div>
          <div className="ve-kpi"><span>Anonymous Guests</span><strong>{stats.guestUsers}</strong></div>
          <div className="ve-kpi"><span>Staff (Admin + Mod)</span><strong>{stats.admins + stats.moderators}</strong></div>
          <div className="ve-kpi"><span>Public Rooms</span><strong>{stats.publicRooms}</strong></div>
          <div className="ve-kpi"><span>Private Rooms</span><strong>{stats.privateRooms}</strong></div>
          <div className="ve-kpi"><span>Stored Messages</span><strong>{stats.totalMessages}</strong></div>
          <div className="ve-kpi"><span>Pending Reports</span><strong>{stats.pendingReports}</strong></div>
        </div>
        </>
      )}

      {tab === 'users' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <form className="ve-card" onSubmit={handleCreateStaff} style={{ display: 'grid', gap: 12 }}>
            <h3 style={{ margin: 0 }}>Add Moderator / Admin / Member Account</h3>
            <div className="ve-grid-4">
              <input value={staffForm.name} onChange={(e) => setStaffForm((f) => ({ ...f, name: e.target.value }))} placeholder="Nickname" required style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }} />
              <input type="email" value={staffForm.email} onChange={(e) => setStaffForm((f) => ({ ...f, email: e.target.value }))} placeholder="Email" required style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }} />
              <input type="password" value={staffForm.password} onChange={(e) => setStaffForm((f) => ({ ...f, password: e.target.value }))} placeholder="Password (6+ chars)" required style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }} />
              <select value={staffForm.role} onChange={(e) => setStaffForm((f) => ({ ...f, role: e.target.value }))} style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }}>
                <option value="moderator">Moderator</option>
                <option value="admin">Admin</option>
                <option value="user">Regular User</option>
              </select>
            </div>
            <button type="submit" className="ve-btn ve-btn-coral ve-btn-sm" style={{ justifySelf: 'start' }}>
              <Plus size={14} /> Create Staff / User
            </button>
          </form>

          <div className="ve-card" style={{ display: 'grid', gap: 12 }}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users by name, email, VE-code, or role…"
              style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }}
            />
            {filteredUsers.map((u) => (
              <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: 12, borderRadius: 12, background: 'var(--surface-soft)' }}>
                <div>
                  <strong>{u.name}</strong> <span className="ve-mono">({u.code})</span> · <span className="ve-mono">{u.isGuest ? 'Guest' : u.email}</span>
                  {u.banned && <span className="ve-badge admin" style={{ marginLeft: 8 }}>BANNED</span>}
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    value={u.role}
                    onChange={(e) => handleRoleChange(u.id, e.target.value)}
                    style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }}
                  >
                    <option value="user">User</option>
                    <option value="moderator">Moderator</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    type="button"
                    className={u.banned ? 've-btn ve-btn-teal ve-btn-sm' : 've-btn ve-btn-danger ve-btn-sm'}
                    disabled={u.role === 'admin'}
                    onClick={() => { setUserSanction(u.id, { banned: !u.banned }); refresh(); }}
                  >
                    {u.banned ? 'Unban' : 'Ban'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'rooms' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <form className="ve-card" onSubmit={handleCreateRoom} style={{ display: 'grid', gap: 10 }}>
            <h3 style={{ margin: 0 }}>Create Featured Room &amp; Global Announcement</h3>
            <div className="ve-grid-3">
              <input value={roomForm.name} onChange={(e) => setRoomForm((f) => ({ ...f, name: e.target.value }))} placeholder="Room Name" required style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }} />
              <select value={roomForm.category} onChange={(e) => setRoomForm((f) => ({ ...f, category: e.target.value }))} style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }}>
                <option value="city">City Room</option>
                <option value="language">Language Hub</option>
                <option value="fandom">Fandom &amp; Topic</option>
              </select>
              <input value={roomForm.description} onChange={(e) => setRoomForm((f) => ({ ...f, description: e.target.value }))} placeholder="Description" style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-strong)', color: 'var(--text)' }} />
            </div>
            <button type="submit" className="ve-btn ve-btn-coral ve-btn-sm" style={{ justifySelf: 'start' }}>Add Public Room</button>
          </form>

          <div className="ve-card" style={{ display: 'grid', gap: 8 }}>
            <label className="ve-field">
              <span>Site-Wide Top Announcement Banner</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <input value={announcementText} onChange={(e) => setAnnouncementText(e.target.value)} placeholder="Leave empty to hide banner" />
                <button
                  type="button"
                  className="ve-btn ve-btn-teal ve-btn-sm"
                  onClick={() => { updateSettings({ announcement: announcementText }); setFeedback('Updated announcement banner.'); refresh(); }}
                >
                  Save Banner
                </button>
              </div>
            </label>
          </div>

          <div className="ve-card" style={{ display: 'grid', gap: 8 }}>
            {rooms.map((r) => (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: 10, borderRadius: 12, background: 'var(--surface-soft)' }}>
                <div>
                  <strong>{r.name}</strong> <span className="ve-mono">({r.isPrivate ? `Private #${r.code}` : r.category})</span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => { updateRoomModeration(r.id, { locked: !r.locked }); refresh(); }}>
                    {r.locked ? 'Unlock' : 'Lock'}
                  </button>
                  <button type="button" className="ve-btn ve-btn-danger ve-btn-sm" onClick={() => { deleteRoom(r.id); refresh(); }}>
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'system' && (
        <div className="ve-grid-2">
          <div className="ve-card" style={{ display: 'grid', gap: 12 }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <BarChart3 size={18} color="var(--coral)" /> Access &amp; Platform Policies
            </h3>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={settings.require18Plus}
                onChange={(e) => { updateSettings({ require18Plus: e.target.checked }); refresh(); }}
              />
              Require 18+ confirmation gate before chat
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={settings.allowGuestEntry}
                onChange={(e) => { updateSettings({ allowGuestEntry: e.target.checked }); refresh(); }}
              />
              Allow Anonymous Guest entry (VE-Code)
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={settings.allowPublicRegistration}
                onChange={(e) => { updateSettings({ allowPublicRegistration: e.target.checked }); refresh(); }}
              />
              Allow public email registrations
            </label>
          </div>

          <div className="ve-card" style={{ display: 'grid', gap: 12 }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Database size={18} color="var(--teal)" /> Database Adapter &amp; Backups ($0 Mode)
            </h3>
            <div className="ve-alert info">
              Active Engine: localStorage + BroadcastChannel ($0/month zero-backend). Follow DATABASE_AND_DEPLOYMENT_GUIDE.md when ready to plug in Supabase/Firebase.
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="ve-btn ve-btn-teal ve-btn-sm" onClick={handleExportDb}>
                <Download size={14} /> Export DB JSON
              </button>
              <label className="ve-btn ve-btn-outline ve-btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Import DB JSON
                <input type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleImportDb} />
              </label>
              <button
                type="button"
                className="ve-btn ve-btn-danger ve-btn-sm"
                onClick={() => { resetDatabaseToSeed(); refresh(); setFeedback('Reset database to clean demo seed.'); }}
              >
                <RefreshCw size={14} /> Reset Demo Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
