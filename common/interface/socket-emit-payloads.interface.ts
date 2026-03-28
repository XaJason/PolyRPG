import { Direction } from '@common/enum/direction.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Player } from '@common/interface/player.interface';
import { Game } from './game.interface';
import { PlayerInfo } from './player.interface';
import { CombatPosture } from '@common/enum/combat-posture.enum';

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

export interface PlayerAttackPayload {
    gameId: string;
    playerId: string;
    direction: Direction;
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
    winnerPlayerId: string;
}

// Combat related payloads

// Client events

// Copy of PlayerAttack, this one should be used and the other
// deleted to standardize combat semantics
export interface InitializeCombatPayload {
    gameId: string;
    playerId: string;
    direction: Direction;
}

export interface ChoosePosturePayload {
    gameId: string;
    playerId: string;
    posture: CombatPosture;
}

// Maybe this can be used to synchronize attack animations
// and whatnot
export interface NextCombatTurnPayload {
    gameId: string;
}

// Server events

export interface CombatInitializedPayload {
    //[Attacker, Attacked]
    playersInCombat: [Player, Player];
}

export interface CombatAttackInfoPayload {
    // [Damage dealt to attacked, damage dealt to attacker]
    attackDamage: [number, number];
}

export interface CombatCountdownInfoPayload {
    countdown: number;
}
