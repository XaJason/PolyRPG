import { FlagDropCause } from '@common/interface/socket-emit-payloads.interface';

export const buildFlagDroppedLogMessage = (droppedByPlayerName: string, cause: FlagDropCause): string => {
    return cause === 'combat'
        ? `${droppedByPlayerName} a perdu le drapeau après une défaite en combat.`
        : `${droppedByPlayerName} a abandonné et a laissé tomber le drapeau.`;
};

export const buildFlagPickedUpLogMessage = (playerName: string): string => {
    return `${playerName} a ramassé le drapeau.`;
};

export const buildFlagTransferredLogMessage = (previousHolderName: string, newHolderName: string): string => {
    return `Transfert de drapeau: ${previousHolderName} -> ${newHolderName}.`;
};

export const buildCtfFlagReturnWinLogMessage = (winnerNames: string[], activePlayerNames: string[]): string => {
    return (
        `Fin de partie CTF: le drapeau a été rapporté au point de départ. ` +
        `Vainqueur(s): ${winnerNames.join(', ')}. Joueurs actifs: ${activePlayerNames.join(', ')}`
    );
};
