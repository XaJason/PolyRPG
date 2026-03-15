import { MOVEMENTS } from '@common/constants';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable } from '@nestjs/common';

@Injectable()
export class GameCombatTargetingService {
    public static findPlayerById(playerId: string, game: Game): Player | null {
        return game.players.find((player) => player.id === playerId) || null;
    }

    public isInTurn(playerId: string, game: Game): boolean {
        return game.turnOrder[game.currentPlayerIndex] === playerId;
    }

    public getTarget(attacker: Player, targetLocation: Coordinate, game: Game): Player | null {
        const targetPlayer = this.findPlayerByPosition(targetLocation, game);
        if (!targetPlayer || targetPlayer.id === attacker.id) return null;

        const attackDirection: Coordinate = {
            x: targetLocation.x - attacker.state.position.x,
            y: targetLocation.y - attacker.state.position.y,
        };

        if (this.isCardinalDirection(attackDirection)) {
            return targetPlayer;
        }

        return null;
    }

    private findPlayerByPosition(position: Coordinate, game: Game): Player | null {
        return game.players.find((player) => player.state.position.x === position.x && player.state.position.y === position.y) || null;
    }

    private isCardinalDirection(direction: Coordinate): boolean {
        return Object.values(MOVEMENTS).some((movement) => movement.x === direction.x && movement.y === direction.y);
    }
}
