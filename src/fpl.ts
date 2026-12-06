export interface FplPlayerRecord {
  id: number;
  web_name: string;
  first_name: string;
  second_name: string;
  team: number;
  element_type: number;
  now_cost: number;
  total_points: number;
  event_points: number;
  form: string;
  goals_scored: number;
  assists: number;
  clean_sheets: number;
  bonus: number;
  ict_index: string;
  expected_goals: string;
  expected_assists: string;
  selected_by_percent: string;
  minutes: number;
  saves: number;
  status: string;
  news: string;
  chance_of_playing_next_round: number | null;
  live: { stats?: Record<string, number> } | null;
}

export interface FplGameweek {
  id: number;
  name: string;
  deadline_time: string;
  is_current?: boolean;
  is_next?: boolean;
  finished?: boolean;
}

export interface FplStanding {
  pos: number;
  club: string;
  gp: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
}

export interface FplPayload {
  fetchedAt: string;
  stale?: boolean;
  warning?: string;
  currentGameweek: FplGameweek | null;
  gameweeks: FplGameweek[];
  teams: Array<{ id: number; name: string; short_name: string; code: number }>;
  positions: Array<{ id: number; singular_name_short: string }>;
  players: FplPlayerRecord[];
  fixtures: Array<{
    id: number;
    event: number | null;
    team_h: number;
    team_a: number;
    team_h_score: number | null;
    team_a_score: number | null;
    kickoff_time: string | null;
    finished: boolean;
    started: boolean;
    team_h_difficulty: number;
    team_a_difficulty: number;
  }>;
}

export interface FplDemoPlayer {
  id: number;
  name: string;
  webName: string;
  club: string;
  position: 'GKP' | 'DEF' | 'MID' | 'FWD';
}

export interface FplMappedPlayer extends FplDemoPlayer {
  fplId: number;
  isDemoFallback?: boolean;
  price: number;
  totalPoints: number;
  gwPoints: number;
  gwMinutes: number;
  form: number[];
  formAvg: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  bonus: number;
  ictIndex: number;
  xG: number;
  xA: number;
  ownership: number;
  minutes: number;
  saves: number;
  status: 'fit' | 'doubt' | 'injured';
  gwEvents: string;
  nextFixtures: Array<{ opponent: string; isHome: boolean; fdr: 1 | 2 | 3 | 4 | 5; gw: number }>;
}

const normalizeName = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

const safeNumber = (value: unknown) => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const clampFdr = (value: number): 1 | 2 | 3 | 4 | 5 =>
  Math.max(1, Math.min(5, Math.round(value))) as 1 | 2 | 3 | 4 | 5;

export async function fetchFplData(): Promise<FplPayload> {
  const response = await fetch('/api/fpl');
  if (!response.ok) throw new Error(`FTPL data service returned HTTP ${response.status}`);
  return response.json() as Promise<FplPayload>;
}

export function buildPremierLeagueStandings(payload: FplPayload): FplStanding[] {
  const table = new Map<number, FplStanding>();

  payload.teams.forEach((team) => {
    table.set(team.id, {
      pos: 0, club: team.short_name, gp: 0, w: 0, d: 0, l: 0,
      gf: 0, ga: 0, gd: 0, pts: 0,
    });
  });

  payload.fixtures.forEach((fixture) => {
    if (!fixture.finished || fixture.team_h_score === null || fixture.team_a_score === null) return;
    const home = table.get(fixture.team_h);
    const away = table.get(fixture.team_a);
    if (!home || !away) return;

    home.gp += 1;
    away.gp += 1;
    home.gf += fixture.team_h_score;
    home.ga += fixture.team_a_score;
    away.gf += fixture.team_a_score;
    away.ga += fixture.team_h_score;

    if (fixture.team_h_score > fixture.team_a_score) {
      home.w += 1; home.pts += 3; away.l += 1;
    } else if (fixture.team_h_score < fixture.team_a_score) {
      away.w += 1; away.pts += 3; home.l += 1;
    } else {
      home.d += 1; away.d += 1; home.pts += 1; away.pts += 1;
    }
  });

  return [...table.entries()]
    .map(([teamId, row]) => ({ ...row, gd: row.gf - row.ga, teamId }))
    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || a.club.localeCompare(b.club))
    .map(({ teamId, ...row }, index) => ({ ...row, pos: index + 1 }));
}

export function mapFplPlayers(
  payload: FplPayload,
  demoPlayers: FplDemoPlayer[] = [],
): FplMappedPlayer[] {
  const teamById = new Map(payload.teams.map((team) => [team.id, team]));
  const positionById = new Map(payload.positions.map((position) => [position.id, position.singular_name_short]));
  const demoByFullName = new Map<string, FplDemoPlayer[]>();
  const demoByWebName = new Map<string, FplDemoPlayer[]>();

  demoPlayers.forEach((demo) => {
    const fullName = normalizeName(demo.name);
    const webName = normalizeName(demo.webName);
    demoByFullName.set(fullName, [...(demoByFullName.get(fullName) || []), demo]);
    demoByWebName.set(webName, [...(demoByWebName.get(webName) || []), demo]);
  });

  const usedDemoIds = new Set<number>();
  const mapped = payload.players.map((player): FplMappedPlayer => {
    const officialPosition = positionById.get(player.element_type);
    const position = (officialPosition === 'GKP' || officialPosition === 'DEF' || officialPosition === 'MID' || officialPosition === 'FWD'
      ? officialPosition : 'MID') as FplMappedPlayer['position'];
    const fullName = normalizeName(`${player.first_name} ${player.second_name}`);
    const webName = normalizeName(player.web_name);

    let candidate = (demoByFullName.get(fullName) || []).find((demo) =>
      !usedDemoIds.has(demo.id) && demo.position === position
    );

    if (!candidate) {
      const webMatches = (demoByWebName.get(webName) || []).filter((demo) =>
        !usedDemoIds.has(demo.id) && demo.position === position
      );
      if (webMatches.length === 1) candidate = webMatches[0];
    }

    if (candidate) usedDemoIds.add(candidate.id);

    const liveStats = player.live?.stats || {};
    const form = safeNumber(player.form);
    const chance = player.chance_of_playing_next_round;
    const status: FplMappedPlayer['status'] =
      player.status === 'i' || player.status === 's' || player.status === 'u' || chance === 0
        ? 'injured'
        : player.status === 'd' || player.status === 'n' || (chance !== null && chance < 100)
          ? 'doubt' : 'fit';
    const team = teamById.get(player.team);
    const stableId = candidate?.id ?? 1_000_000 + player.id;
    const mappedPlayer = {
      id: stableId,
      fplId: player.id,
      isDemoFallback: false,
      name: `${player.first_name} ${player.second_name}`.trim(),
      webName: player.web_name,
      club: team?.short_name || String(player.team),
      position,
      price: safeNumber(player.now_cost) / 10,
      totalPoints: safeNumber(player.total_points),
      gwPoints: safeNumber(liveStats.total_points ?? player.event_points),
      gwMinutes: safeNumber(liveStats.minutes),
      form: [form],
      formAvg: form,
      goals: safeNumber(player.goals_scored),
      assists: safeNumber(player.assists),
      cleanSheets: safeNumber(player.clean_sheets),
      bonus: safeNumber(player.bonus),
      ictIndex: safeNumber(player.ict_index),
      xG: safeNumber(player.expected_goals),
      xA: safeNumber(player.expected_assists),
      ownership: safeNumber(player.selected_by_percent),
      minutes: safeNumber(player.minutes),
      saves: safeNumber(player.saves),
      status,
      gwEvents: player.news || '',
      nextFixtures: payload.fixtures
        .filter((fixture) => fixture.event !== null
          && fixture.event >= (payload.currentGameweek?.id || 1)
          && (fixture.team_h === player.team || fixture.team_a === player.team))
        .sort((a, b) => (a.event || 0) - (b.event || 0) || (a.kickoff_time || '').localeCompare(b.kickoff_time || ''))
        .slice(0, 3)
        .map((fixture) => ({
          opponent: teamById.get(fixture.team_h === player.team ? fixture.team_a : fixture.team_h)?.short_name || 'TBC',
          isHome: fixture.team_h === player.team,
          fdr: clampFdr(fixture.team_h === player.team ? fixture.team_h_difficulty : fixture.team_a_difficulty),
          gw: fixture.event || 0,
        })),
    } as FplMappedPlayer;

    return candidate ? { ...candidate, ...mappedPlayer, id: candidate.id, fplId: player.id } : mappedPlayer;
  });

  const unmatchedDemoPlayers = demoPlayers.filter((demo) => !usedDemoIds.has(demo.id));
  return [...mapped, ...unmatchedDemoPlayers.map((demo) => ({
    ...demo,
    fplId: 0,
    isDemoFallback: true,
  } as FplMappedPlayer))];
}
