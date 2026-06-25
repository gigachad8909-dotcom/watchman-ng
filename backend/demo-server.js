/**
 * OpenWatch NG — Demo Server (no database required)
 * Serves realistic seed data so you can preview the full UI.
 */

const http    = require('http');
const express = require('express');
const cors    = require('cors');
const { Server } = require('socket.io');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, {
  cors: { origin: '*', methods: ['GET','POST'] },
});

app.use(cors());
app.use(express.json());

// ── Seed Data ──────────────────────────────────────────────────────────────────

const now = Date.now();
const h   = (n) => new Date(now - n * 3600000).toISOString();

const INCIDENTS = [
  {
    id: '1', title: 'Armed robbery at First Bank branch, Victoria Island',
    summary: 'Gunmen raided a First Bank branch on Ozumba Mbadiwe Avenue, Victoria Island at approximately 09:45 AM. Three armed suspects made away with undisclosed sum. Two bank staff sustained minor injuries. Police have cordoned off the area.',
    category: 'robbery', severity: 'high',
    location: { lat: 6.4268, lng: 3.4216, state: 'Lagos', lga: 'Eti-Osa', address: 'Ozumba Mbadiwe Ave, Victoria Island', accuracy: 'exact' },
    occurredAt: h(2), reportedAt: h(1.5), source: 'news', sourceName: 'Punch',
    sourceUrl: 'https://punchng.com', fatalities: 0, injuries: 2,
    confidenceScore: 0.91, corroborationCount: 4, isVerified: true,
    tags: ['armed-robbery', 'bank', 'lagos'],
  },
  {
    id: '2', title: 'Suicide bomb attack at Monday Market, Maiduguri',
    summary: 'A suspected suicide bomber detonated an explosive device at Monday Market in Maiduguri, Borno State. Preliminary reports indicate at least 8 fatalities and over 15 injuries. JTF forces have secured the area and evacuation is underway.',
    category: 'bombing', severity: 'critical',
    location: { lat: 11.8464, lng: 13.1603, state: 'Borno', lga: 'Maiduguri', address: 'Monday Market, Maiduguri', accuracy: 'exact' },
    occurredAt: h(5), reportedAt: h(4.5), source: 'news', sourceName: 'Channels TV',
    sourceUrl: 'https://channelstv.com', fatalities: 8, injuries: 15,
    confidenceScore: 0.94, corroborationCount: 7, isVerified: true,
    tags: ['boko-haram', 'explosion', 'borno', 'civilians'],
  },
  {
    id: '3', title: 'Suspected Fulani herdsmen attack in Plateau villages',
    summary: 'A pre-dawn attack by suspected Fulani herdsmen on farming communities in Barkin Ladi LGA left three people dead and several houses burnt. Residents have fled to IDP camps in Jos. Security forces deployed to restore order.',
    category: 'terrorism', severity: 'critical',
    location: { lat: 9.5195, lng: 8.9012, state: 'Plateau', lga: 'Barkin Ladi', address: 'Barkin Ladi LGA, Plateau State', accuracy: 'approximate' },
    occurredAt: h(8), reportedAt: h(7), source: 'news', sourceName: 'Daily Post',
    sourceUrl: 'https://dailypost.ng', fatalities: 3, injuries: 7,
    confidenceScore: 0.82, corroborationCount: 3, isVerified: false,
    tags: ['herdsmen', 'farmer-herder', 'plateau', 'idp'],
  },
  {
    id: '4', title: 'Kidnapping of oil worker near Warri, Delta State',
    summary: 'An oil company staff member was abducted along the Warri–Sapele road by gunmen believed to be militants. The victim, a staff of a major IOC contractor, was taken at gunpoint. Police and DSS have launched a rescue operation.',
    category: 'kidnapping', severity: 'high',
    location: { lat: 5.5273, lng: 5.7510, state: 'Delta', lga: 'Warri', address: 'Warri-Sapele Road, Warri', accuracy: 'approximate' },
    occurredAt: h(12), reportedAt: h(11), source: 'news', sourceName: 'Vanguard',
    sourceUrl: 'https://vanguardngr.com', fatalities: 0, injuries: 1,
    confidenceScore: 0.85, corroborationCount: 3, isVerified: false,
    tags: ['oil-sector', 'kidnapping', 'niger-delta'],
  },
  {
    id: '5', title: 'Protest at NNPC headquarters, Abuja turns violent',
    summary: 'A peaceful demonstration by ASUU affiliate members at the NNPC Tower, Central Business District, turned confrontational after police deployed tear gas. Several protesters were injured. The group is demanding immediate payment of withheld salaries.',
    category: 'protest', severity: 'medium',
    location: { lat: 9.0579, lng: 7.4951, state: 'FCT', lga: 'Abuja Municipal', address: 'NNPC Tower, Central Business District, Abuja', accuracy: 'exact' },
    occurredAt: h(6), reportedAt: h(5.5), source: 'news', sourceName: 'The Nation',
    sourceUrl: 'https://thenationonlineng.net', fatalities: 0, injuries: 4,
    confidenceScore: 0.88, corroborationCount: 5, isVerified: true,
    tags: ['protest', 'asuu', 'abuja', 'police'],
  },
  {
    id: '6', title: 'Mass shooting at beer parlour, Anambra',
    summary: 'Unknown gunmen opened fire at a popular bar on Awka Road, Onitsha, killing two and wounding five others. Eyewitnesses say the attackers arrived on motorcycles. Police are investigating possible cult rivalry.',
    category: 'shooting', severity: 'high',
    location: { lat: 6.1444, lng: 6.7871, state: 'Anambra', lga: 'Onitsha', address: 'Awka Road, Onitsha', accuracy: 'approximate' },
    occurredAt: h(18), reportedAt: h(17), source: 'news', sourceName: 'Vanguard',
    sourceUrl: 'https://vanguardngr.com', fatalities: 2, injuries: 5,
    confidenceScore: 0.80, corroborationCount: 2, isVerified: false,
    tags: ['cult', 'shooting', 'onitsha'],
  },
  {
    id: '7', title: 'Kidnap-for-ransom gang busted in Kaduna',
    summary: 'DSS operatives in collaboration with Army Intelligence arrested a six-man kidnap gang in Chikun LGA, Kaduna. The gang had abducted over a dozen victims in the past two months. Victims were recovered safely.',
    category: 'kidnapping', severity: 'medium',
    location: { lat: 10.4241, lng: 7.4461, state: 'Kaduna', lga: 'Chikun', address: 'Chikun LGA, Kaduna', accuracy: 'approximate' },
    occurredAt: h(20), reportedAt: h(19), source: 'news', sourceName: 'Punch',
    sourceUrl: 'https://punchng.com', fatalities: 0, injuries: 0,
    confidenceScore: 0.90, corroborationCount: 4, isVerified: true,
    tags: ['dss', 'arrested', 'kaduna', 'gang-busted'],
  },
  {
    id: '8', title: 'BVN phishing scam targets POS operators in Kano',
    summary: 'Financial regulators have issued an alert following a series of BVN-linked phishing attacks targeting POS operators across Kano metropolis. Over 40 victims have been identified with losses totaling ₦18 million.',
    category: 'scam', severity: 'medium',
    location: { lat: 12.0022, lng: 8.5920, state: 'Kano', lga: 'Kano Municipal', address: 'Kano Metropolis', accuracy: 'city-level' },
    occurredAt: h(24), reportedAt: h(23), source: 'news', sourceName: 'Punch',
    sourceUrl: 'https://punchng.com', fatalities: 0, injuries: 0,
    confidenceScore: 0.83, corroborationCount: 3, isVerified: true,
    tags: ['fraud', 'bvn', 'pos', 'kano'],
  },
  {
    id: '9', title: 'Flood displaces 2,000+ in Bayelsa communities',
    summary: 'Torrential rains have caused severe flooding in Kolokuma/Opokuma and Yenagoa LGAs of Bayelsa State. NEMA reports over 2,000 residents displaced. Emergency response teams are distributing relief materials.',
    category: 'flood', severity: 'high',
    location: { lat: 4.9267, lng: 6.2676, state: 'Bayelsa', lga: 'Yenagoa', address: 'Yenagoa, Bayelsa State', accuracy: 'city-level' },
    occurredAt: h(10), reportedAt: h(9), source: 'news', sourceName: 'Vanguard',
    sourceUrl: 'https://vanguardngr.com', fatalities: 0, injuries: 0,
    confidenceScore: 0.87, corroborationCount: 5, isVerified: true,
    tags: ['flood', 'nema', 'displacement', 'bayelsa'],
  },
  {
    id: '10', title: 'Cult clash kills 4 in Owerri, Imo State',
    summary: 'A clash between rival cult groups in the Aladinma area of Owerri left four people dead and six injured. Police have deployed reinforcements and three suspects are in custody. Residents are advised to avoid the area.',
    category: 'cult_violence', severity: 'high',
    location: { lat: 5.4836, lng: 7.0353, state: 'Imo', lga: 'Owerri Municipal', address: 'Aladinma Housing Estate, Owerri', accuracy: 'exact' },
    occurredAt: h(30), reportedAt: h(29), source: 'news', sourceName: 'Daily Post',
    sourceUrl: 'https://dailypost.ng', fatalities: 4, injuries: 6,
    confidenceScore: 0.86, corroborationCount: 3, isVerified: false,
    tags: ['cult', 'owerri', 'imo'],
  },
  {
    id: '11', title: 'Tanker explosion on Apapa-Oshodi Expressway',
    summary: 'A fuel tanker lost control and exploded near the Cele Bridge on Apapa-Oshodi Expressway, Lagos. One person confirmed dead, three others critically injured. The fire has been doused by Lagos State Fire Service. Heavy gridlock persists.',
    category: 'accident', severity: 'high',
    location: { lat: 6.5244, lng: 3.3497, state: 'Lagos', lga: 'Oshodi-Isolo', address: 'Cele Bridge, Apapa-Oshodi Expressway', accuracy: 'exact' },
    occurredAt: h(14), reportedAt: h(13.5), source: 'user_report', sourceName: 'User Report',
    fatalities: 1, injuries: 3,
    confidenceScore: 0.72, corroborationCount: 2, isVerified: false,
    tags: ['tanker', 'fire', 'lagos', 'expressway'],
  },
  {
    id: '12', title: 'Market fire guts stalls in Oyo, ₦50m loss',
    summary: 'An early morning fire destroyed over 40 shops at the Dugbe Market in Ibadan. Estimated losses exceed ₦50 million. Fire service contained the blaze after two hours. No fatalities reported but some traders lost life savings.',
    category: 'fire', severity: 'medium',
    location: { lat: 7.3775, lng: 3.9029, state: 'Oyo', lga: 'Ibadan South-West', address: 'Dugbe Market, Ibadan', accuracy: 'exact' },
    occurredAt: h(36), reportedAt: h(35), source: 'news', sourceName: 'Punch',
    sourceUrl: 'https://punchng.com', fatalities: 0, injuries: 3,
    confidenceScore: 0.89, corroborationCount: 4, isVerified: true,
    tags: ['fire', 'market', 'ibadan', 'losses'],
  },
];

const DAILY_BRIEF = {
  id: 'brief-demo-1',
  date: new Date().toISOString(),
  headline: 'Nigeria records elevated security activity across 10 states. Northeast and South-South regions remain highest concern with two critical incidents in the last 24 hours.',
  threatLevel: { level: 'high', score: 62, trend: 'rising' },
  summary: 'Intelligence monitoring recorded 12 significant security incidents across Nigeria today. Critical events include a suicide bomb attack in Maiduguri with 8 fatalities and a coordinated herdsmen attack in Plateau State. Lagos accounts for the highest urban incident density. Security forces are actively responding in all affected areas.',
  hotspots: ['Borno', 'Lagos', 'Plateau', 'Delta', 'Anambra'],
  keyDevelopments: [
    'Suicide bombing at Maiduguri Monday Market — 8 killed, 15+ injured; JTF on scene',
    'Herdsmen attack in Barkin Ladi, Plateau — 3 dead, multiple villages evacuated',
    'Bank robbery in Victoria Island, Lagos — police pursuing suspects',
    'DSS arrests six-man kidnap gang in Kaduna — over 12 previous victims freed',
  ],
  incidentBreakdown: {
    bombing: 1, terrorism: 1, robbery: 1, kidnapping: 2,
    shooting: 1, protest: 1, cult_violence: 1, flood: 1,
    scam: 1, accident: 1, fire: 1, other: 0,
  },
  totalIncidents: 12,
  generatedAt: new Date().toISOString(),
};

// ── Routes ─────────────────────────────────────────────────────────────────────

app.get('/api/health', (_req, res) => res.json({ status: 'ok', mode: 'demo' }));

app.get('/api/incidents', (req, res) => {
  let items = [...INCIDENTS];
  const { categories, severities, states, q, verifiedOnly } = req.query;
  if (categories) {
    const cats = categories.split(',');
    items = items.filter(i => cats.includes(i.category));
  }
  if (severities) {
    const sevs = severities.split(',');
    items = items.filter(i => sevs.includes(i.severity));
  }
  if (states) {
    const sts = states.split(',');
    items = items.filter(i => sts.includes(i.location.state));
  }
  if (verifiedOnly === 'true') items = items.filter(i => i.isVerified);
  if (q) {
    const lq = q.toLowerCase();
    items = items.filter(i =>
      i.title.toLowerCase().includes(lq) ||
      i.summary.toLowerCase().includes(lq) ||
      i.location.address.toLowerCase().includes(lq) ||
      i.location.state.toLowerCase().includes(lq)
    );
  }
  res.json({ success: true, data: { items, total: items.length, page: 1, pageSize: 50, hasMore: false } });
});

app.get('/api/incidents/nearby', (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  const r   = parseFloat(req.query.radiusKm) || 100;
  const nearby = INCIDENTS.filter(i => {
    const d = Math.sqrt((i.location.lat - lat) ** 2 + (i.location.lng - lng) ** 2) * 111;
    return d <= r;
  });
  res.json({ success: true, data: nearby });
});

app.get('/api/incidents/:id', (req, res) => {
  const inc = INCIDENTS.find(i => i.id === req.params.id);
  if (!inc) return res.status(404).json({ success: false, error: 'Not found' });
  res.json({ success: true, data: inc });
});

app.get('/api/brief', (_req, res) => {
  res.json({ success: true, data: DAILY_BRIEF });
});

app.post('/api/reports', (req, res) => {
  const newId = String(INCIDENTS.length + 1);
  const body  = req.body;
  const newInc = {
    id: newId,
    title:      body.title || 'User Report',
    summary:    body.description || '',
    category:   body.category || 'other',
    severity:   'medium',
    location:   body.location || { lat: 9.082, lng: 8.675, state: 'Unknown', lga: '', address: '' },
    occurredAt: body.occurredAt || new Date().toISOString(),
    reportedAt: new Date().toISOString(),
    source:     'user_report',
    sourceName: 'User Report',
    fatalities: 0, injuries: 0,
    confidenceScore: 0.55, corroborationCount: 1, isVerified: false,
    tags: ['user-report'],
  };
  INCIDENTS.unshift(newInc);
  // Broadcast new incident to all socket clients
  io.emit('incident:new', newInc);
  res.json({ success: true, data: { id: newId, incidentId: newId } });
});

app.get('/api/geocode/reverse', async (req, res) => {
  const { lat, lng } = req.query;
  if (!lat || !lng) return res.json({ success: true, data: null });
  try {
    const { default: axios } = await import('axios');
    const r = await axios.get(`https://nominatim.openstreetmap.org/reverse`, {
      params: { lat, lon: lng, format: 'json', addressdetails: 1, zoom: 16 },
      headers: { 'User-Agent': 'OpenWatchNG/1.0' },
      timeout: 6000,
    });
    const a = r.data.address || {};
    const parts = [a.road, a.neighbourhood || a.suburb, a.city || a.town || a.village].filter(Boolean);
    res.json({ success: true, data: {
      address: parts.join(', ') || r.data.display_name,
      state:   (a.state || '').replace(' State',''),
      lga:     a.county || a.city_district || a.city || '',
    }});
  } catch {
    res.json({ success: true, data: null });
  }
});

app.get('/api/geocode', async (req, res) => {
  const q = req.query.q;
  if (!q) return res.json({ success: true, data: null });
  try {
    const { default: axios } = await import('axios');
    const r = await axios.get(`https://nominatim.openstreetmap.org/search`, {
      params: { q: `${q}, Nigeria`, format: 'json', limit: 1, countrycodes: 'ng', addressdetails: 1 },
      headers: { 'User-Agent': 'OpenWatchNG/1.0' },
      timeout: 6000,
    });
    if (!r.data?.length) return res.json({ success: true, data: null });
    const item = r.data[0];
    const a    = item.address || {};
    res.json({ success: true, data: {
      lat:     parseFloat(item.lat),
      lng:     parseFloat(item.lon),
      display: item.display_name,
      state:   (a.state || '').replace(' State',''),
      lga:     a.county || a.city_district || a.city || '',
    }});
  } catch {
    res.json({ success: true, data: null });
  }
});

// ── Socket.io ─────────────────────────────────────────────────────────────────

io.on('connection', (socket) => {
  console.log('[Socket] Connected:', socket.id);
  // Send a welcome alert after 3 seconds
  setTimeout(() => {
    socket.emit('alert:new', {
      id: 'welcome-alert',
      incidentId: '2',
      incident: INCIDENTS[1],
      triggeredAt: new Date().toISOString(),
      distanceKm: 0,
      read: false,
    });
  }, 3000);
  socket.on('disconnect', () => console.log('[Socket] Disconnected:', socket.id));
});

// ── Start ──────────────────────────────────────────────────────────────────────
const PORT = 4000;
server.listen(PORT, () => {
  console.log(`\n  ┌────────────────────────────────────────────┐`);
  console.log(`  │   OpenWatch NG — Demo Server on :${PORT}      │`);
  console.log(`  │   12 seed incidents · Daily brief ready    │`);
  console.log(`  └────────────────────────────────────────────┘\n`);
});
