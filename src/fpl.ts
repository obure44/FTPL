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
export interface FplPayload {
  fetchedAt: string;
  stale?: boolean;
  warning?: string;
  currentGameweek: { id: number; name: string; deadline_time: string; is_current?: boolean; is_next?: boolean } | null;
  gameweeks: any[];
  teams: Array<{ id: number; name: string; short_name: string; code: number }>;
  positions: Array<{ id: number; singular_name_short: string }>;
  players: FplPlayerRecord[];
  fixtures: Array<{ id: number; event: number | null; team_h: number; team_a: number; team_h_score: number | null; team_a_score: number | null; kickoff_time: string | null; finished: boolean; started: boolean; team_h_difficulty: number; team_a_difficulty: number }>;
}
export async function fetchFplData(): Promise<FplPayload> {
  const response = await fetch('/api/fpl');
  if (!response.ok) throw new Error(`FTPL data service returned HTTP ${response.status}`);
  return response.json();
}
export function mapFplPlayers(payload: FplPayload) {
  const teamById = new Map(payload.teams.map((team) => [team.id, team]));
  const positionById = new Map(payload.positions.map((position) => [position.id, position.singular_name_short]));
  return payload.players.map((p) => {
    const liveStats = p.live?.stats || {};
    const form = Number(p.form) || 0;
    const chance = p.chance_of_playing_next_round;
    const status = p.status === 'i' || p.status === 's' || p.status === 'u' || chance === 0
      ? 'injured' : p.status === 'd' || p.status === 'n' || (chance !== null && chance < 100) ? 'doubt' : 'fit';
    const position = positionById.get(p.element_type);
    return {
      id: p.id,
      name: `${p.first_name} ${p.second_name}`.trim(),
      webName: p.web_name,
      club: teamById.get(p.team)?.short_name || String(p.team),
      position: (position === 'GKP' || position === 'DEF' || position === 'MID' || position === 'FWD' ? position : 'MID') as 'GKP' | 'DEF' | 'MID' | 'FWD',
      price: p.now_cost / 10,
      totalPoints: p.total_points,
      gwPoints: p.event_points,
      form: [form],
      formAvg: form,
      goals: p.goals_scored,
      assists: p.assists,
      cleanSheets: p.clean_sheets,
      bonus: p.bonus,
      ictIndex: Number(p.ict_index) || 0,
      xG: Number(p.expected_goals) || 0,
      xA: Number(p.expected_assists) || 0,
      ownership: Number(p.selected_by_percent) || 0,
      minutes: p.minutes,
      saves: p.saves,
      status,
      gwEvents: p.news || '',
      nextFixtures: payload.fixtures.filter((fixture) => fixture.event !== null && fixture.event >= (payload.currentGameweek?.id || 1) && (fixture.team_h === p.team || fixture.team_a === p.team)).sort((a,b) => (a.event || 0) - (b.event || 0)).slice(0,3).map((fixture) => ({
        opponent: teamById.get(fixture.team_h === p.team ? fixture.team_a : fixture.team_h)?.short_name || 'TBC',
        isHome: fixture.team_h === p.team,
        fdr: (fixture.team_h === p.team ? fixture.team_h_difficulty : fixture.team_a_difficulty) as 1 | 2 | 3 | 4 | 5,
        gw: fixture.event || 0,
      })),
    };
  });
}
