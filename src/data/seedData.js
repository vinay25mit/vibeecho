export function hashPasswordSync(password = '') {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  const str = `vibeecho:${String(password)}`;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `ve_${(h2 >>> 0).toString(16)}${(h1 >>> 0).toString(16)}`;
}

export const INTEREST_TAGS = [
  'Hindi',
  'Hinglish',
  'English Practice',
  'Music',
  'Cricket',
  'K-Pop',
  'Coding',
  'Exam Prep',
  'Movies',
  'Late Night',
  'Tech',
  'Travel',
  'Gaming',
  'Fitness',
  'Books',
  'Art',
  'Chai & Coffee',
  'Startups',
];

export const LANGUAGES = ['All Languages', 'Hindi / Hinglish', 'English', 'Bengali', 'Marathi', 'Tamil', 'Telugu', 'Bhojpuri'];

export const AGE_BRACKETS = ['Any Age', '18–24', '25–34', '35+'];

export const VIBE_FILTERS = ['Any Vibe', 'Casual Chat', 'Deep Talk', 'Fun & Games', 'Study / Career', 'Music & Movies'];

export const REGIONS = ['All India', 'Global', 'North India', 'South India', 'West India', 'East India'];

export const QUICK_REACTIONS = ['❤️', '😂', '🔥', '😮', '👏'];

export const STICKER_PACK = [
  { id: 'chai', emoji: '☕', label: 'Chai Time', bg: 'linear-gradient(135deg, #f59e0b, #ea580c)' },
  { id: 'brain', emoji: '🧠', label: 'Big Brain', bg: 'linear-gradient(135deg, #8b5cf6, #ec4899)' },
  { id: 'vibe', emoji: '✨', label: 'Vibe Check', bg: 'linear-gradient(135deg, #14b8a6, #0ea5e9)' },
  { id: 'plot', emoji: '🎬', label: 'Plot Twist', bg: 'linear-gradient(135deg, #f43f5e, #fb7185)' },
  { id: 'nocap', emoji: '🔥', label: 'No Cap', bg: 'linear-gradient(135deg, #ef4444, #f97316)' },
  { id: 'lol', emoji: '😂', label: 'Send Help', bg: 'linear-gradient(135deg, #eab308, #f59e0b)' },
  { id: 'night', emoji: '🌙', label: 'Good Night', bg: 'linear-gradient(135deg, #1e293b, #6366f1)' },
  { id: 'gg', emoji: '🎮', label: 'GG Well Played', bg: 'linear-gradient(135deg, #06b6d4, #3b82f6)' },
  { id: 'respect', emoji: '🙌', label: 'Respect', bg: 'linear-gradient(135deg, #10b981, #14b8a6)' },
  { id: 'green', emoji: '🟢', label: 'Green Flag', bg: 'linear-gradient(135deg, #22c55e, #15803d)' },
  { id: 'red', emoji: '🚩', label: 'Red Flag', bg: 'linear-gradient(135deg, #dc2626, #f43f5e)' },
  { id: 'purple', emoji: '💜', label: 'ARMY Purple', bg: 'linear-gradient(135deg, #9333ea, #c084fc)' },
];

export const VIBE_MATCH_QUESTIONS = [
  { id: 'vm1', q: 'Ideal weekend energy?', a: 'Cozy room, chai & playlists', b: 'Spontaneous road trip / cafe hopping' },
  { id: 'vm2', q: 'First message style?', a: 'Jump straight into a weird debate', b: 'Warm hello & gentle small talk' },
  { id: 'vm3', q: 'Texting rhythm?', a: 'Rapid-fire 5 short texts in a row', b: 'Thoughtful paragraph replies' },
  { id: 'vm4', q: 'Late-night craving?', a: 'Maggi / street chaat', b: 'Ice cream / cold coffee' },
  { id: 'vm5', q: 'Music mood right now?', a: 'Indie / Lo-fi / Acoustic chill', b: 'Upbeat Bollywood / K-Pop / Hip-Hop' },
  { id: 'vm6', q: 'Movie night pick?', a: 'Mind-bending thriller or sci-fi', b: 'Feel-good comedy or slice-of-life' },
  { id: 'vm7', q: 'When stressed out?', a: 'Talk it through with someone', b: 'Put on headphones & zone out' },
  { id: 'vm8', q: 'Peak productive hour?', a: 'Sunrise / Early morning', b: 'Midnight / 2 AM' },
];

export const RED_FLAG_SCENARIOS = [
  { id: 'rf1', text: 'Replies 14 hours later with just "hmm" or "ok"' },
  { id: 'rf2', text: 'Leaves voice notes on 2x speed but sends 4-minute rants' },
  { id: 'rf3', text: 'Asks for your Instagram handle in the very first 2 messages' },
  { id: 'rf4', text: 'Makes playlists specifically for late-night drives' },
  { id: 'rf5', text: 'Spoils the ending of a movie before asking if you watched it' },
  { id: 'rf6', text: 'Remembers small random details you mentioned days ago' },
  { id: 'rf7', text: 'Orders dessert before even checking the main course menu' },
  { id: 'rf8', text: 'Never skips an intro song on their favorite anime or K-drama' },
  { id: 'rf9', text: 'Uses 100% battery confidence at 4% without carrying a charger' },
  { id: 'rf10', text: 'Turns every deep emotional conversation into a sarcastic meme' },
  { id: 'rf11', text: 'Shares street food without guarding the last pani puri' },
  { id: 'rf12', text: 'Starts a debate on pineapple on pizza just to wake the chat up' },
];

export const SEED_ROOMS = [
  // City Rooms
  { id: 'room-delhi', name: 'Delhi NCR Hangout', category: 'city', description: 'Metro rides, CP chai, North Campus & late-night Delhi vibes.', language: 'Hindi / Hinglish', code: null, isPrivate: false, locked: false, pinned: true, onlineHint: 42 },
  { id: 'room-mumbai', name: 'Mumbai Local Lounge', category: 'city', description: 'Marine Drive sunsets, Bollywood talk & Maximum City stories.', language: 'Hindi / Hinglish', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 38 },
  { id: 'room-blr', name: 'Bengaluru Tech & Coffee', category: 'city', description: 'Filter coffee, startups, Indiranagar weather & Silk Board rants.', language: 'English', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 35 },
  { id: 'room-patna', name: 'Patna & Bihar Junction', category: 'city', description: 'BPSC prep breaks, Ganga ghat evenings & Litti Chokha debates.', language: 'Hindi / Hinglish', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 29 },
  { id: 'room-kol', name: 'Kolkata Adda', category: 'city', description: 'Park Street, football, Rabindra Sangeet & timeless evening adda.', language: 'Bengali', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 24 },
  { id: 'room-hyd', name: 'Hyderabad Deccan Hub', category: 'city', description: 'Charminar, biryani debates, Hitech City & weekend cinema.', language: 'English', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 26 },
  { id: 'room-pune', name: 'Pune Campus & Hills', category: 'city', description: 'College life, Lonavala drives, Misal Pav & chill chats.', language: 'Marathi', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 21 },
  { id: 'room-jaipur', name: 'Jaipur Pink City Chat', category: 'city', description: 'Heritage forts, Rajasthani culture & cozy evening talks.', language: 'Hindi / Hinglish', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 19 },

  // Language Hubs
  { id: 'room-hinglish', name: 'Hindi & Hinglish Lounge', category: 'language', description: 'Friendly desi conversations, shayari, memes & music recommendations.', language: 'Hindi / Hinglish', code: null, isPrivate: false, locked: false, pinned: true, onlineHint: 64 },
  { id: 'room-english', name: 'Spoken English Practice', category: 'language', description: 'Judgment-free text fluency, interviews, vocabulary & daily speaking prep.', language: 'English', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 51 },
  { id: 'room-south', name: 'South India Connect', category: 'language', description: 'Tamil, Telugu, Kannada & Malayalam cultural exchanges and movies.', language: 'Tamil', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 27 },
  { id: 'room-bengali', name: 'Bangla Culture & Books', category: 'language', description: 'Literature, Satyajit Ray cinema, music & friendly Bengali chat.', language: 'Bengali', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 18 },

  // Fandom & Topic Hubs
  { id: 'room-kpop', name: 'K-Pop ARMY & BLINK Hub', category: 'fandom', description: 'BTS, BLACKPINK, Stray Kids, comebacks, quiz challenges & idol birthdays!', language: 'English', code: null, isPrivate: false, locked: false, pinned: true, onlineHint: 49, isKpopHub: true },
  { id: 'room-cricket', name: 'Cricket & IPL Arena', category: 'fandom', description: 'Live match reactions, Kohli/Rohit debates, fantasy picks & iconic overs.', language: 'Hindi / Hinglish', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 53 },
  { id: 'room-anime', name: 'Anime & Manga Club', category: 'fandom', description: 'One Piece, Jujutsu Kaisen, Attack on Titan theories & top OSTs.', language: 'English', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 31 },
  { id: 'room-coding', name: 'Coding, AI & Startups', category: 'fandom', description: 'JavaScript, React, Python, indie hacking & career roadmaps.', language: 'English', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 33 },
  { id: 'room-study', name: 'Study Break & Exam Hall', category: 'fandom', description: 'UPSC, BPSC, SSC, GATE & JEE aspirants unwinding after study sessions.', language: 'Hindi / Hinglish', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 44 },
  { id: 'room-latenight', name: '2 AM Late Night Chill', category: 'fandom', description: 'Quiet thoughts, acoustic playlists, deep questions & insomnia company.', language: 'Hindi / Hinglish', code: null, isPrivate: false, locked: false, pinned: false, onlineHint: 47 },
];

export const WOULD_YOU_RATHER_PROMPTS = [
  { a: 'Live in Mumbai with free penthouse rent', b: 'Travel full-time around Europe for free' },
  { a: 'Only listen to 90s Bollywood songs forever', b: 'Only listen to K-Pop & Lo-Fi beats forever' },
  { a: 'Have unlimited filter coffee & chai for life', b: 'Have unlimited street food for life' },
  { a: 'Speak 5 languages fluently', b: 'Master every musical instrument' },
  { a: 'Start every morning at 5 AM energized', b: 'Stay awake till 3 AM with zero tiredness' },
  { a: 'Never use social media again', b: 'Never watch movies or web series again' },
  { a: 'Work remotely from the mountains in Manali', b: 'Work from a beachside cafe in Goa' },
  { a: 'Know the ending of every story beforehand', b: 'Forget your favorite movie so you can rewatch it fresh' },
  { a: 'Have a teleportation watch', b: 'Have a time-pause watch for 1 hour daily' },
  { a: 'Always speak in Hinglish rhymes', b: 'Only communicate in emojis for a week' },
  { a: 'Win front-row concert tickets every year', b: 'Win VIP World Cup Final tickets once' },
  { a: 'Build a billion-dollar AI startup', b: 'Live peacefully on a self-sustaining farm' },
];

export const ICEBREAKER_PROMPTS = [
  'Kya chal raha hai? Pick a song that matches your mood right now 🎧',
  'Tea vs Coffee — and why is masala chai undefeated? ☕',
  'What is one underrated movie or web series everyone should watch once?',
  'If you had a free weekend flight anywhere in India, where are you landing?',
  'Night owl or early bird? Be honest! 🦉',
  'Tell me one plot twist from your life that sounds made up.',
  'Last screenshot on your phone — what is it without looking? 😄',
  'Street food showdown: Pani Puri, Momos, or Dosa?',
  'What hobby did you pick up randomly and end up loving?',
  'English practice prompt: Describe your dream city in 3 sentences!',
  'Agar kal bina kisi tension ke chutti mile, poora din kaise bitaoge?',
  'Best late-night snack when hunger hits at 1:30 AM?',
];

export const KPOP_QUIZ_QUESTIONS = [
  { q: 'Which BTS album features the track "Spring Day"?', options: ['Map of the Soul: 7', 'You Never Walk Alone', 'BE', 'Love Yourself: Tear'], answer: 1 },
  { q: 'What is the official fandom name of BLACKPINK?', options: ['ARMY', 'BLINK', 'ONCE', 'STAY'], answer: 1 },
  { q: 'Which K-Pop group debuted with "Hype Boy" and "Attention"?', options: ['IVE', 'LE SSERAFIM', 'NewJeans', 'aespa'], answer: 2 },
  { q: 'Who is the leader of Stray Kids (3RACHA)?', options: ['Lee Know', 'Hyunjin', 'Bang Chan', 'Felix'], answer: 2 },
  { q: 'Which SEVENTEEN member is known as the main producer?', options: ['Woozi', 'Mingyu', 'Hoshi', 'S.Coups'], answer: 0 },
];

export const IDOL_BIRTHDAYS = [
  { month: 'Dec', day: '04', idol: 'Jin (BTS)', note: 'Dec 4 · Worldwide Handsome' },
  { month: 'Dec', day: '09', idol: 'Minho (SHINee) & Ni-ki (ENHYPEN)', note: 'Dec 9' },
  { month: 'Dec', day: '30', idol: 'V / Taehyung (BTS) & Joshua (SEVENTEEN)', note: 'Dec 30' },
  { month: 'Jan', day: '03', idol: 'Jisoo (BLACKPINK)', note: 'Jan 3' },
  { month: 'Jan', day: '16', idol: 'Jennie (BLACKPINK)', note: 'Jan 16' },
  { month: 'Feb', day: '18', idol: 'j-hope (BTS) & Vernon (SEVENTEEN)', note: 'Feb 18' },
];

export function buildInitialDatabase() {
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 1000 * 60 * 18).toISOString();

  const users = [
    {
      id: 'user-admin-1',
      code: 'VE-0001',
      name: 'Aarav (Admin)',
      email: 'admin@vibeecho.app',
      passwordHash: hashPasswordSync('Admin@123'),
      role: 'admin',
      isGuest: false,
      verified18Plus: true,
      language: 'Hindi / Hinglish',
      interests: ['Tech', 'Coding', 'Music', 'Late Night'],
      bio: 'Platform Administrator & Safety Lead at VibeEcho.',
      banned: false,
      banReason: '',
      mutedUntil: null,
      warnings: 0,
      blockedIds: [],
      friends: [],
      createdAt: '2026-11-10T10:00:00.000Z',
      lastActiveAt: now,
    },
    {
      id: 'user-mod-1',
      code: 'VE-0002',
      name: 'Meera (Mod)',
      email: 'mod@vibeecho.app',
      passwordHash: hashPasswordSync('Mod@123'),
      role: 'moderator',
      isGuest: false,
      verified18Plus: true,
      language: 'English',
      interests: ['K-Pop', 'English Practice', 'Books', 'Music'],
      bio: 'Community Moderator helping keep rooms chill & friendly.',
      banned: false,
      banReason: '',
      mutedUntil: null,
      warnings: 0,
      blockedIds: [],
      friends: [],
      createdAt: '2026-11-12T10:00:00.000Z',
      lastActiveAt: now,
    },
    {
      id: 'user-member-1',
      code: 'VE-1042',
      name: 'Rohan_Vibes',
      email: 'user@vibeecho.app',
      passwordHash: hashPasswordSync('User@123'),
      role: 'user',
      isGuest: false,
      verified18Plus: true,
      language: 'Hindi / Hinglish',
      interests: ['Hindi', 'Cricket', 'Exam Prep', 'Chai & Coffee'],
      bio: 'Looking for good conversations between study sessions!',
      banned: false,
      banReason: '',
      mutedUntil: null,
      warnings: 0,
      blockedIds: [],
      friends: [{ id: 'user-mod-1', code: 'VE-0002', name: 'Meera (Mod)', addedAt: earlier }],
      createdAt: '2026-11-18T10:00:00.000Z',
      lastActiveAt: now,
    },
    {
      id: 'user-sample-spammer',
      code: 'VE-8821',
      name: 'PromoBot_Demo',
      email: 'demo-flagged@vibeecho.app',
      passwordHash: hashPasswordSync('Demo@123'),
      role: 'user',
      isGuest: true,
      verified18Plus: true,
      language: 'Hindi / Hinglish',
      interests: ['Tech'],
      bio: 'Sample flagged user for Moderator Portal demonstration.',
      banned: false,
      banReason: '',
      mutedUntil: null,
      warnings: 1,
      blockedIds: [],
      friends: [],
      createdAt: '2026-12-03T12:00:00.000Z',
      lastActiveAt: earlier,
    },
  ];

  const messagesByRoom = {
    'room-hinglish': [
      { id: 'msg-1', roomId: 'room-hinglish', senderId: 'user-member-1', senderCode: 'VE-1042', senderName: 'Rohan_Vibes', senderRole: 'user', text: 'Namaste sabko! Chai pee li kya sham ki? ☕', kind: 'text', createdAt: earlier },
      { id: 'msg-2', roomId: 'room-hinglish', senderId: 'user-mod-1', senderCode: 'VE-0002', senderName: 'Meera (Mod)', senderRole: 'moderator', text: 'Welcome to Hindi & Hinglish Lounge! Keep chats respectful & zero personal numbers.', kind: 'mod-notice', createdAt: now },
    ],
    'room-delhi': [
      { id: 'msg-3', roomId: 'room-delhi', senderId: 'user-member-1', senderCode: 'VE-1042', senderName: 'Rohan_Vibes', senderRole: 'user', text: 'Anyone up for late evening CP vs Hauz Khas debate? 😄', kind: 'text', createdAt: earlier },
    ],
    'room-kpop': [
      { id: 'msg-4', roomId: 'room-kpop', senderId: 'user-mod-1', senderCode: 'VE-0002', senderName: 'Meera (Mod)', senderRole: 'moderator', text: 'Happy Jin Day to all ARMYs here! 💜 Try the K-Pop Quiz tab above!', kind: 'text', createdAt: now },
    ],
  };

  const reports = [
    {
      id: 'rep-seed-1',
      reportedUserId: 'user-sample-spammer',
      reportedUserCode: 'VE-8821',
      reportedUserName: 'PromoBot_Demo',
      reporterId: 'user-member-1',
      reporterCode: 'VE-1042',
      reporterName: 'Rohan_Vibes',
      roomId: 'random-chat',
      reason: 'Spam & sharing promotional links repeatedly',
      details: 'Dropped external link immediately after matching.',
      transcript: [
        { senderName: 'PromoBot_Demo', senderCode: 'VE-8821', text: 'Hey check my channel promo link right now!!', createdAt: earlier },
        { senderName: 'Rohan_Vibes', senderCode: 'VE-1042', text: 'Please stop spamming.', createdAt: earlier },
      ],
      status: 'pending',
      resolution: null,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: earlier,
    },
  ];

  const modLogs = [
    {
      id: 'log-seed-1',
      actorId: 'user-mod-1',
      actorName: 'Meera (Mod)',
      actorRole: 'moderator',
      action: 'WARN_USER',
      targetLabel: 'PromoBot_Demo (VE-8821)',
      notes: 'Issued first warning for repeated greeting spam.',
      createdAt: earlier,
    },
  ];

  const settings = {
    siteName: 'VibeEcho',
    require18Plus: true,
    allowGuestEntry: true,
    allowPublicRegistration: true,
    zeroDatabaseMode: true,
    ephemeralGuestDefault: true,
    allowOptionalP2PCalls: true,
    announcement: 'VibeEcho · 100% Free Anonymous Guest Chat — Zero Database, Zero Chat History Stored, Live Global Matching & Knot-Style Mini-Games!',
    autoMod: {
      enabled: true,
      blockLinks: true,
      blockPhoneNumbers: true,
      spamMaxMessages: 5,
      spamWindowSeconds: 8,
      blockedWords: ['nude', 'sext', 'whatsapp me', 'telegram @', 'scam', 'abuse123'],
    },
  };

  return {
    version: 1,
    rooms: SEED_ROOMS,
    users,
    messagesByRoom,
    reports,
    modLogs,
    settings,
    sessions: {},
  };
}
