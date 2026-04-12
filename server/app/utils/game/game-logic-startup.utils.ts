import { FullGame } from '@app/game/interfaces/full-game.interface';
import { shuffleArray } from '@app/utils/array.utils';
import { getStartingPositions } from '@app/utils/game/game-movement.utils';
import { markVisitedTile } from '@app/utils/game/game-stats-tracker.utils';
import { GameType } from '@common/enum/game-type.enum';

export function assignStartingPositionsForGame(game: FullGame): void {
    const availablePositions = getStartingPositions(game.gameMap);
    const shuffledPositions = shuffleArray(availablePositions);

    for (let index = 0; index < game.players.length; index++) {
        game.players[index].state.startingPoint = shuffledPositions[index];
        game.players[index].state.position = { ...shuffledPositions[index] };
        markVisitedTile(game, game.players[index], game.players[index].state.position);
    }

    for (let index = game.players.length; index < shuffledPositions.length; index++) {
        const position = shuffledPositions[index];
        delete game.gameMap.tiles[position.x][position.y].object;
    }
}

export function assignTeamsForGameMode(game: FullGame): void {
    if (game.gameMap.gameType !== GameType.Ctf) {
        game.players.forEach((player) => {
            delete player.team;
        });
        return;
    }

    const shuffledPlayers = shuffleArray(game.players);
    const half = shuffledPlayers.length / 2;

    shuffledPlayers.forEach((player, index) => {
        player.team = index < half ? 0 : 1;
    });
}
