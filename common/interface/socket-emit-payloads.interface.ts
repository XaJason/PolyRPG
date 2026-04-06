import { CombatPosture } from '@common/enum/combat-posture.enum';
import { Direction } from '@common/enum/direction.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { FlagTransferDirection } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Game } from './game.interface';
import { PlayerCombatInfo } from './player-combat-stats.interface';
import { PlayerInfo } from './player.interface';

export type FlagDropCause = 'combat' | 'abandon';

export interface Log {
    text: string;
    playersInvolved: string[];
    time: string;
}

export interface LogPayload {
    gameId: string;
    log: Log;
}
export interface JoinGameLobbyPayload {
    gameId: string;
}

export interface JoinGamePayload {
    gameId: string;
    playerId: string;
}

export interface JoinChatRoomPayload {
    gameId: string;
}
export interface GameStateChangedPayload {
    game: Game;
}

export interface LobbyNotificationPayload {
    message: string;
}

export interface TakenAvatarsPayload {
    takenAvatars: number[];
}

export interface AvatarUpdatePayload {
    avatarIndex: number;
    gameId: string;
}

export interface AvatarPayload {
    avatarIndex: number;
}

export interface PlayerJoinedPayload {
    player: PlayerInfo;
}

export interface PlayerDisconnectedPayload {
    playerId: string;
}

export interface PlayerKickPayload {
    gameId: string;
    kickedPlayerId: string;
}

export interface ClosedGameRoomPayload {
    reason: string;
}

export interface SendMessagePayload {
    message: string;
    gameId: string;
}

export interface ReceiveMessagePayload {
    message: string;
    senderName: string;
    time: string;
}

// Client events interfaces

export interface PlayerMovePayload {
    gameId: string;
    playerId: string;
    direction: Direction;
}

export interface PlayerActionPayload {
    gameId: string;
    playerId: string;
    direction: Direction;
}

export interface SanctuaryInteractionPayload extends PlayerActionPayload {
    mode: SanctuaryInteractionMode;
}

export interface FlagTransferRequestPayload {
    gameId: string;
    targetPlayerName: string;
}

export interface FlagTransferResponsePayload {
    gameId: string;
    accepted: boolean;
}

export interface ActionResultMessagePayload {
    message: string;
}

export interface EndTurnPayload {
    gameId: string;
    playerId: string;
}

export interface TeleportPayload {
    gameId: string;
    playerId: string;
    destination: Coordinate;
}

export interface SetDebugModePayload {
    gameId: string;
    debugMode: boolean;
}

export interface StartGamePayload {
    gameId: string;
}

// Server events interfaces

export interface GameStartedPayload {
    initialGame: Game;
}

export interface PlayerMovedPayload {
    players: Player[];
}

export interface PlayerAttackedPayload {
    players: Player[];
}

export interface PlayerTeleportedPayload {
    players: Player[];
    teleportedPlayerId: string;
}

export interface TurnStartingPayload {
    playerInTurnId: string;
}

export interface MovesPayload {
    moves: Coordinate[];
}

export interface TurnStartedPayload {
    currentTurnPlayerId: string;
}

export interface PlayerLeftPayload {
    leavingPlayerId: string;
}

export interface CountdownInfoPayload {
    countdown: number;
}

export interface DebugInfoPayload {
    isDebugActive: boolean;
}

export interface GameOverPayload {
    winnerPlayerId?: string;
    winnerPlayerIds?: string[];
    durationInSeconds?: number;
    endedAtMs?: number;
}

export interface ChoosePosturePayload {
    gameId: string;
    playerId: string;
    posture: CombatPosture;
}

// Server events

export interface CombatInitializedPayload {
    //[Attacker, Attacked]
    playersInCombat: [Player, Player];
}

export interface CombatInfoPayload {
    // [Damage dealt to attacked, damage dealt to attacker]
    combatInfo: [PlayerCombatInfo, PlayerCombatInfo];
    players: Player[];
}

export interface CombatCountdownInfoPayload {
    countdown: number;
}

export interface CombatFinalResultsPayload {
    message: string;
}

export interface FlagTransferRequestedPayload {
    initiatorName: string;
    direction: FlagTransferDirection;
}

export interface FlagTransferredPayload {
    newHolderName: string;
    previousHolderName: string;
}

export interface FlagTransferRefusedPayload {}

export interface FlagDroppedPayload {
    position: Coordinate;
    droppedByPlayerName: string;
    cause: FlagDropCause;
}
