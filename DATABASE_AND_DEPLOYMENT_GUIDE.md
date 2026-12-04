# VibeEcho — Zero-Database Forever (`$0/Month`) & Optional Database Upgrade Guide

Location: `C:\Users\lenovo\OneDrive\Desktop\WebEmpire\VibeEcho`

---

## 1. Mode 1 (Active Default): 100% Zero-Database Always-Guest Forever (`$0/month`)

**Can VibeEcho run live forever without any database and at `$0` cost?**
**Yes — and that is now the active default!**

When you keep VibeEcho in **Zero-Database Ephemeral Guest Mode**:
- **Zero Server Database:** Chat messages NEVER touch any database. 1-on-1 random chat messages, voice notes, blurred photos, reactions, mini-game moves, and room chats stay strictly in **browser RAM** and disappear cleanly when a user skips or closes the tab.
- **Worldwide Live Matching (`$0` Forever):** `src/services/realtimeAdapter.js` connects directly from browsers using **`mqtt`** over Secure WebSockets (`wss://broker.emqx.io:8084/mqtt` with automatic failover to `wss://broker.hivemq.com:8884/mqtt`, always publishing with `retain: false`) alongside native `BroadcastChannel` for same-browser tabs.
- **Optional Mutual-Consent P2P Calls (`$0` Forever):** Voice and Video calls are strictly opt-in and only start when both strangers explicitly accept, using browser WebRTC + free public Google STUN (`stun:stun.l.google.com:19302`) with zero media servers.
- **Always-Guest Entry:** Visitors click **Start Anonymous Guest Chat — Free Forever** to get an ephemeral `VE-XXXX` code without registering or storing personal emails anywhere.
- **Zero Hosting Bill:** Static files (`dist/`) host cleanly for free on **Cloudflare Pages** (unlimited bandwidth, `$0/month`).

---

## 2. Quick Commands & Staff Portal Logins

```powershell
cd C:\Users\lenovo\OneDrive\Desktop\WebEmpire\VibeEcho
npm install
npm run dev      # Opens locally on http://localhost:5185
npm test         # Runs unit, matching & RBAC security tests
npm run build    # Builds static dist/ folder ready for Cloudflare Pages
```

### Seeded Staff & Test Accounts (`Staff / Mod / Admin Login` Tab)
| Role | Email | Password | Capabilities |
| --- | --- | --- | --- |
| **Administrator** | `admin@vibeecho.app` | `Admin@123` | Full Admin Portal (`#admin`), role promotion/demotion, create staff accounts, room creation/deletion, site announcements, global policies, JSON backup export/import, plus Moderator & Chat features |
| **Moderator** | `mod@vibeecho.app` | `Mod@123` | Moderator Portal (`#moderator`), resolve Reports Queue (Warn / Mute 15m / 1h / 24h / Ban / Dismiss), inspect/lock rooms, delete messages, broadcast Moderator Notices, edit Auto-Mod filters & Audit Log |
| **Registered Member** | `user@vibeecho.app` | `User@123` | Random 1-on-1 matching, Public City/Language/Fandom Hubs, Private 6-digit invite rooms, VibeFriends list, Report/Block, Mini-Games |
| **Anonymous Guest** | *1-click Guest Entry* | *None* | Confirm 18+ → auto-assigned `VE-XXXX` code, instant global ephemeral chat, all Knot-style mini-games & match filters (`$0` free) |

---

## 3. Feature Matrix (StrangerTalk.in + Knot.chat Combined, All Free)
- **Anonymous 1-on-1 Random Matching:** Free filters for **Language**, **Age Bracket**, **Vibe / Intent**, **Region**, and **Interest Tags** + instant Next Stranger skip.
- **Private 6-Digit Rooms & Public Hubs:** Shareable `#room/123456` links, Indian City rooms, Language practice lounges, and Fandom hubs (including K-Pop Quiz & Birthdays).
- **Knot-Style Ephemeral Messaging:** Quoted **Reply-to-Message**, live **Emoji Reactions**, built-in **Sticker Pack**, ephemeral **Voice Notes** (auto-vanish on exit), and **Blurred Ephemeral Photos** (tap-to-reveal shield).
- **Knot-Style Mini-Games Suite:** **Vibe Match** (`%` compatibility quiz), **Red Flag / Green Flag / Beige Flag**, **Would You Rather**, **Speed Math Quiz**, **Tic-Tac-Toe**, and **Icebreakers**.
- **Optional Mutual-Consent WebRTC Calls:** Text-first by default; optional Voice or Video P2P call activates only if both users click Accept.

---

## 4. Optional Future Upgrade: Connect Free Supabase / Firebase (Only If You Ever Want Permanent History)
If you ever change your mind later and want persistent user profiles or chat history, toggle `zeroDatabaseMode: false` in Admin Settings and wire free Supabase PostgreSQL (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) or Firebase Spark (`VITE_FIREBASE_*`) in `src/services/dataStore.js`. Otherwise, **leave it in Zero-Database mode (`$0/month` forever)**!
