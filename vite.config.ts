import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

let cachedFplPayload: any = null;
let cachedAt = 0;
let pendingFplRequest: Promise<any> | null = null;
const FIVE_MINUTES = 5 * 60 * 1000;
const FPL_API = 'https://fantasy.premierleague.com/api';

async function fetchFplSnapshot() {
  const get = async (path: string) => {
    const response = await fetch(`${FPL_API}/${path}`, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`FPL API returned HTTP ${response.status}`);
    return response.json();
  };
  const bootstrap = await get('bootstrap-static/');
  const events = bootstrap.events || [];
  const currentGameweek = events.find((event: any) => event.is_current)
    || events.find((event: any) => event.is_next)
    || events.filter((event: any) => !event.finished).sort((a: any, b: any) => a.id - b.id)[0]
    || events[events.length - 1]
    || null;
  const [fixtures, live] = await Promise.all([
    get('fixtures/'),
    currentGameweek ? get(`event/${currentGameweek.id}/live/`) : Promise.resolve({ elements: [] }),
  ]);
  const liveById = new Map((live.elements || []).map((item: any) => [item.id, item]));
  const payload = {
    fetchedAt: new Date().toISOString(),
    currentGameweek,
    gameweeks: events,
    teams: bootstrap.teams || [],
    positions: bootstrap.element_types || [],
    players: (bootstrap.elements || []).map((player: any) => ({ ...player, live: liveById.get(player.id) || null })),
    fixtures: Array.isArray(fixtures) ? fixtures : [],
  };
  if (!payload.players.length || !payload.teams.length) throw new Error('FPL returned incomplete data');
  cachedFplPayload = payload;
  cachedAt = Date.now();
  return payload;
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'ftpl-fpl-development-api',
      configureServer(server) {
        server.middlewares.use('/api/fpl', async (req: any, res: any) => {
          res.setHeader('Cache-Control', 'no-store');
          if (req.method !== 'GET') {
            res.statusCode = 405;
            res.end(JSON.stringify({ error: 'Method not allowed' }));
            return;
          }
          if (cachedFplPayload && Date.now() - cachedAt < FIVE_MINUTES) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ...cachedFplPayload, stale: false }));
            return;
          }
          try {
            if (!pendingFplRequest) pendingFplRequest = fetchFplSnapshot();
            const payload = await pendingFplRequest;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ...payload, stale: false }));
          } catch (error) {
            if (cachedFplPayload) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ...cachedFplPayload, stale: true, warning: 'FPL is unavailable; serving the last successful refresh.' }));
            } else {
              res.statusCode = 503;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'FPL API unavailable' }));
            }
          } finally {
            pendingFplRequest = null;
          }
        });
      },
    },
  ],
});
