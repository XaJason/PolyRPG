import { CombatPosture } from '@common/enum/combat-posture.enum';

export interface PostureSelectionContext {
    playersInCombat: [string, string];
    attackerPosture: CombatPosture | null;
    attackedPosture: CombatPosture | null;
    resolve: (() => void) | null;
    round: number;

    // AI suggested fields to have cleaner forfeit handling and avoid
    // potential issues with intervals after timeouts/forfeits/exceptions
    forfeitWinnerId?: string;
    activeInterval: ReturnType<typeof setInterval> | null;
}
