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

export interface CaptaincySelection {
  captainPlayerId: number;
  viceCaptainPlayerId: number;
}

export interface CaptaincyStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const DEFAULT_CAPTAINCY: CaptaincySelection = {
  captainPlayerId: 19,
  viceCaptainPlayerId: 21,
};

export function getCaptaincyStorageKey(username: string): string {
  const account = username.trim().toLocaleLowerCase();
  return `ftpl_captaincy_v1:${encodeURIComponent(account)}`;
}

export function loadCaptaincySelection(
  storage: Pick<CaptaincyStorage, 'getItem'>,
  username: string,
  defaults: CaptaincySelection = DEFAULT_CAPTAINCY
): CaptaincySelection {
  try {
    const raw = storage.getItem(getCaptaincyStorageKey(username));
    if (!raw) return { ...defaults };
    const saved = JSON.parse(raw) as Partial<CaptaincySelection>;
    const captainPlayerId = Number(saved.captainPlayerId);
    const viceCaptainPlayerId = Number(saved.viceCaptainPlayerId);
    if (
      !Number.isSafeInteger(captainPlayerId) || captainPlayerId <= 0 ||
      !Number.isSafeInteger(viceCaptainPlayerId) || viceCaptainPlayerId <= 0 ||
      captainPlayerId === viceCaptainPlayerId
    ) return { ...defaults };
    return { captainPlayerId, viceCaptainPlayerId };
  } catch {
    return { ...defaults };
  }
}

export function saveCaptaincySelection(
  storage: Pick<CaptaincyStorage, 'setItem'>,
  username: string,
  selection: CaptaincySelection
): void {
  if (
    !Number.isSafeInteger(selection.captainPlayerId) || selection.captainPlayerId <= 0 ||
    !Number.isSafeInteger(selection.viceCaptainPlayerId) || selection.viceCaptainPlayerId <= 0 ||
    selection.captainPlayerId === selection.viceCaptainPlayerId
  ) return;
  storage.setItem(getCaptaincyStorageKey(username), JSON.stringify(selection));
}
