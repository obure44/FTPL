// Vercel serverless endpoint for official Fantasy Premier League data.
// The browser talks only to this same-origin endpoint, avoiding FPL CORS restrictions.
let lastSuccessfulPayload: any = null;
let lastFetchedAt = 0;
let inFlight: Promise<any> | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000;
const FPL = 'https://fantasy.premierleague.com/api';

async function fetchJson(url: string) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'FTPL-live-data/1.0', Accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`FPL returned HTTP ${response.status}`);
  return response.json();
}

async function loadFplData() {
  const bootstrap = await fetchJson(`${FPL}/bootstrap-static/`);
  const events = Array.isArray(bootstrap.events) ? bootstrap.events : [];
  const currentEvent = events.find((event: any) => event.is_current)
    || events.find((event: any) => event.is_next)
    || events.filter((event: any) => !event.finished).sort((a: any, b: any) => a.id - b.id)[0]
    || events[events.length - 1]
    || null;
  const [fixtures, live] = await Promise.all([
    fetchJson(`${FPL}/fixtures/`),
    currentEvent ? fetchJson(`${FPL}/event/${currentEvent.id}/live/`) : Promise.resolve({ elements: [] }),
  ]);
  const liveById = new Map((live.elements || []).map((item: any) => [item.id, item]));
  const payload = {
    fetchedAt: new Date().toISOString(),
    gameweeks: events,
    currentGameweek: currentEvent,
    teams: bootstrap.teams || [],
    positions: bootstrap.element_types || [],
    players: (bootstrap.elements || []).map((player: any) => ({
      ...player,
      live: liveById.get(player.id) || null,
    })),
    fixtures: Array.isArray(fixtures) ? fixtures : [],
  };
  if (!payload.players.length || !payload.teams.length) throw new Error('FPL returned incomplete player or club data');
  lastSuccessfulPayload = payload;
  lastFetchedAt = Date.now();
  return payload;
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  if (lastSuccessfulPayload && Date.now() - lastFetchedAt < CACHE_TTL_MS) {
    return res.status(200).json({ ...lastSuccessfulPayload, stale: false });
  }
  try {
    if (!inFlight) inFlight = loadFplData();
    const payload = await inFlight;
    return res.status(200).json({ ...payload, stale: false });
  } catch (error) {
    if (lastSuccessfulPayload) {
      return res.status(200).json({
        ...lastSuccessfulPayload,
        stale: true,
        warning: 'The FPL API is temporarily unavailable. Showing the last successful server refresh.',
      });
    }
    return res.status(503).json({
      error: 'The FPL API is temporarily unavailable and no server cache exists yet.',
      detail: error instanceof Error ? error.message : 'Unknown upstream error',
    });
  } finally {
    inFlight = null;
  }
}
