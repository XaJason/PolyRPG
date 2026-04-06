import { FlagDropCause } from '@common/interface/socket-emit-payloads.interface';

export const buildFlagDroppedLogMessage = (droppedByPlayerName: string, cause: FlagDropCause): string => {
    return cause === 'combat'
        ? `${droppedByPlayerName} a perdu le drapeau apres une defaite en combat.`
        : `${droppedByPlayerName} a abandonne et a laisse tomber le drapeau.`;
};

export const buildFlagTransferredLogMessage = (previousHolderName: string, newHolderName: string): string => {
    return `Transfert de drapeau: ${previousHolderName} -> ${newHolderName}.`;
};
