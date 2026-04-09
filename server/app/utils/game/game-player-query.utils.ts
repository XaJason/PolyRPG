import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

export function findPlayerById(playerId: string, game: Game): Player | null {
    return game.players.find((player) => player.id === playerId) ?? null;
}

export function isPlayerInTurn(playerId: string, game: Game): boolean {
    return game.turnOrder[game.currentPlayerIndex] === playerId;
}

export function findPlayerByPosition(position: Coordinate, game: Game, excludePlayerId?: string): Player | null {
    return (
        game.players.find((player) => {
            const isExcluded = player.id === excludePlayerId;
            if (isExcluded) return false;

            return isPlayerAtPosition(player, position);
        }) ?? null
    );
}

export function isPlayerAtPosition(player: Player, position: Coordinate): boolean {
    const playerPosition = player.state.position;
    return playerPosition?.x === position.x && playerPosition?.y === position.y;
}
