export interface CaptaincyPlayer {
  gwPoints: number;
  gwMinutes?: number;
}

const hasPlayedThisGameweek = (player: CaptaincyPlayer | undefined): boolean => {
  if (!player) return false;
  return (player.gwMinutes ?? 0) > 0 || player.gwPoints > 0;
};

export function resolveEffectiveCaptainId(
  playersById: Record<number, CaptaincyPlayer>,
  captainPlayerId: number,
  viceCaptainPlayerId: number,
  gameweekFinished: boolean
): number | null {
  if (hasPlayedThisGameweek(playersById[captainPlayerId])) return captainPlayerId;
  if (gameweekFinished && hasPlayedThisGameweek(playersById[viceCaptainPlayerId])) {
    return viceCaptainPlayerId;
  }
  return null;
}

export function getIndividualCaptainBonus(
  playerId: number,
  effectiveCaptainId: number | null,
  baseGameweekPoints: number
): number {
  return playerId === effectiveCaptainId ? baseGameweekPoints : 0;
}
