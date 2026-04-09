import { PlayerActionPayloadDto, PlayerMovePayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { GameCombatService } from '@app/services/game/combat/game-combat.service';
import { GameMovementService } from '@app/services/game/movement/game-movement.service';
import { GameSanctuaryService } from '@app/services/game/sanctuary/game-sanctuary.service';
import { Direction } from '@common/enum/direction.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { VirtualAction } from '@common/interface/virtual-player-action.interface';
import { Injectable } from '@nestjs/common';

@Injectable()
export class VirtualPlayerActionService {
    constructor(
        private readonly gameMovementService: GameMovementService,
        private readonly gameCombatService: GameCombatService,
        private readonly gameSanctuaryService: GameSanctuaryService,
    ) {}

    async execute(game: Game, player: Player, command: VirtualAction): Promise<boolean> {
        switch (command.type) {
            case 'move':
                return this.executeMove(game.id, player.id, command.direction);
            case 'attack':
                await this.executeAttack(game.id, player.id, command.direction);
                return false;
            case 'door':
                await this.executeDoorToggle(game.id, player.id, command.direction);
                return false;
            case 'sanctuary':
                await this.executeSanctuaryInteraction(game.id, player.id, command.direction, command.mode);
                return false;
            default:
                return true;
        }
    }

    private async executeMove(gameId: string, playerId: string, direction: Direction): Promise<boolean> {
        const movePayload: PlayerMovePayloadDto = { gameId, playerId, direction };
        const moveResult = await this.gameMovementService.handlePlayerMove(movePayload);
        return moveResult?.shouldEndTurn ?? false;
    }

    private async executeAttack(gameId: string, playerId: string, direction: Direction): Promise<void> {
        const actionPayload: PlayerActionPayloadDto = { gameId, playerId, direction };
        await this.gameCombatService.playerAttack(actionPayload);
    }

    private async executeDoorToggle(gameId: string, playerId: string, direction: Direction): Promise<void> {
        const actionPayload: PlayerActionPayloadDto = { gameId, playerId, direction };
        await this.gameMovementService.toggleDoor(actionPayload);
    }

    private async executeSanctuaryInteraction(gameId: string, playerId: string, direction: Direction, mode: SanctuaryInteractionMode): Promise<void> {
        await this.gameSanctuaryService.handleVirtualSanctuaryInteraction({ gameId, playerId, direction, mode });
    }
}
