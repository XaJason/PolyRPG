import { InternalSanctuaryInteractionPayload } from '@app/common/interfaces/events/domain-event-payloads.interface';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { VirtualActionType } from '@app/enum/virtual-action-type.enum';
import { VirtualAction } from '@app/game/interfaces/virtual-player-action.interface';
import { PlayerActionPayloadDto, PlayerMovePayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { emitAsyncWithErrorHandlingAndWait } from '@app/utils/event-emitter.utils';
import { Direction } from '@common/enum/direction.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

interface SanctuaryInteractionExecutionContext {
    gameId: string;
    playerId: string;
    direction: Direction;
    mode: SanctuaryInteractionMode;
}

@Injectable()
export class VirtualPlayerActionService {
    private readonly logger = new Logger(VirtualPlayerActionService.name);

    constructor(private readonly eventEmitter: EventEmitter2) {}

    async execute(game: Game, player: Player, command: VirtualAction): Promise<boolean> {
        switch (command.type) {
            case VirtualActionType.Move:
                return this.executeMove(game.id, player.id, command.direction);
            case VirtualActionType.Attack:
                await this.executeAttack(game.id, player.id, command.direction);
                return false;
            case VirtualActionType.Door:
                await this.executeDoorToggle(game.id, player.id, command.direction);
                return false;
            case VirtualActionType.Sanctuary:
                await this.executeSanctuaryInteraction({
                    gameId: game.id,
                    playerId: player.id,
                    direction: command.direction,
                    mode: command.mode,
                });
                return false;
            default:
                return true;
        }
    }

    private async executeMove(gameId: string, playerId: string, direction: Direction): Promise<boolean> {
        const movePayload: PlayerMovePayloadDto = { gameId, playerId, direction };
        await emitAsyncWithErrorHandlingAndWait(this.eventEmitter, this.logger, DomainEvents.PlayerMove, movePayload);
        return false;
    }

    private async executeAttack(gameId: string, playerId: string, direction: Direction): Promise<void> {
        const actionPayload: PlayerActionPayloadDto = { gameId, playerId, direction };
        await emitAsyncWithErrorHandlingAndWait(this.eventEmitter, this.logger, DomainEvents.PlayerAttack, actionPayload);
    }

    private async executeDoorToggle(gameId: string, playerId: string, direction: Direction): Promise<void> {
        const actionPayload: PlayerActionPayloadDto = { gameId, playerId, direction };
        await emitAsyncWithErrorHandlingAndWait(this.eventEmitter, this.logger, DomainEvents.DoorToggle, actionPayload);
    }

    private async executeSanctuaryInteraction(context: SanctuaryInteractionExecutionContext): Promise<void> {
        const { gameId, playerId, direction, mode } = context;
        const sanctuaryPayload: InternalSanctuaryInteractionPayload = {
            gameId,
            playerId,
            direction,
            mode,
            socketId: '',
        };
        await emitAsyncWithErrorHandlingAndWait(this.eventEmitter, this.logger, DomainEvents.SanctuaryInteract, sanctuaryPayload);
    }
}
