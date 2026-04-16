import { Injectable, inject } from '@angular/core';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import {
    EndTurnPayload,
    PlayerActionPayload,
    PlayerKickPayload,
    PlayerMovePayload,
    SanctuaryInteractionPayload,
    SetDebugModePayload,
    StartGamePayload,
    TeleportPayload,
    ChoosePosturePayload,
} from '@common/interface/socket-emit-payloads.interface';

@Injectable({
    providedIn: 'root',
})
export class GameCommandService {
    private readonly socketService = inject(SocketService);

    kickPlayer(payload: PlayerKickPayload): void {
        this.socketService.emit(SocketEvents.PlayerKick, payload);
    }

    playerMove(payload: PlayerMovePayload): void {
        this.socketService.emit(SocketEvents.PlayerMove, payload);
    }

    playerAttack(payload: PlayerActionPayload): void {
        this.socketService.emit(SocketEvents.PlayerAttack, payload);
    }

    toggleDoor(payload: PlayerActionPayload): void {
        this.socketService.emit(SocketEvents.DoorToggle, payload);
    }

    interactWithSanctuary(payload: SanctuaryInteractionPayload): void {
        this.socketService.emit(SocketEvents.SanctuaryInteract, payload);
    }

    endTurn(payload: EndTurnPayload): void {
        this.socketService.emit(SocketEvents.EndTurn, payload);
    }

    toggleDebugMode(payload: SetDebugModePayload): void {
        this.socketService.emit(SocketEvents.SetDebugMode, payload);
    }

    teleport(payload: TeleportPayload): void {
        this.socketService.emit(SocketEvents.Teleport, payload);
    }

    startGame(payload: StartGamePayload): void {
        this.socketService.emit(SocketEvents.StartGame, payload);
    }

    choosePosture(payload: ChoosePosturePayload): void {
        this.socketService.emit(SocketEvents.ChoosePosture, payload);
    }
}
