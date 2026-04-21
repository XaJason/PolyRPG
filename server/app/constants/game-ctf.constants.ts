import { FlagDropCause } from '@common/interface/socket-emit-payloads.interface';

export const buildFlagDroppedLogMessage = (droppedByPlayerName: string, cause: FlagDropCause): string => {
    return cause === 'combat'
        ? `${droppedByPlayerName} lost the flag after a combat defeat.`
        : `${droppedByPlayerName} disconnected and dropped the flag.`;
};

export const buildFlagPickedUpLogMessage = (playerName: string): string => {
    return `${playerName} picked up the flag.`;
};

export const buildFlagTransferredLogMessage = (previousHolderName: string, newHolderName: string): string => {
    return `Flag transfer: ${previousHolderName} -> ${newHolderName}.`;
};

export const buildCtfFlagReturnWinLogMessage = (winnerNames: string[], activePlayerNames: string[]): string => {
    return (
        `CTF game over: the flag was returned to the start point. ` +
        `Winner(s): ${winnerNames.join(', ')}. Active players: ${activePlayerNames.join(', ')}`
    );
};
