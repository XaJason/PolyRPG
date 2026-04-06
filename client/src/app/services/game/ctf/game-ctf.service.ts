import { Injectable, computed, inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';
import { GameType } from '@common/enum/game-type.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Player } from '@common/interface/player.interface';
import {
    FlagTransferRequestPayload,
    FlagTransferRequestedPayload,
    FlagTransferResponsePayload,
} from '@common/interface/socket-emit-payloads.interface';

const EMPTY_PLAYERS: readonly Player[] = [];

@Injectable({
    providedIn: 'root',
})
export class GameCtfService {
    private readonly gameStore = inject(GameStoreService);
    private readonly playerService = inject(PlayerService);
    private readonly socketService = inject(SocketService);

    private readonly game = this.gameStore.getGame();
    private readonly isCtfGame = computed<boolean>(() => this.game()?.gameMap.gameType === GameType.Ctf);
    private readonly players = computed<readonly Player[]>(() => this.game()?.players ?? EMPTY_PLAYERS);
    private readonly pendingTransfer = computed(() => this.game()?.pendingFlagTransfer ?? null);
    private readonly selfName = computed<string | null>(() => {
        const selfId = this.playerService.getPlayer()?.id;
        if (!selfId) return null;

        const selfPlayer = this.players().find((player) => player.id === selfId);
        return selfPlayer?.name ?? null;
    });

    readonly pendingIncomingTransfer = computed<FlagTransferRequestedPayload | null>(() => {
        if (!this.isCtfGame()) return null;

        const pendingTransfer = this.pendingTransfer();
        const selfName = this.selfName();
        if (!pendingTransfer || !selfName || pendingTransfer.targetName !== selfName) {
            return null;
        }

        return {
            initiatorName: pendingTransfer.initiatorName,
            direction: pendingTransfer.direction,
        };
    });
    readonly pendingIncomingTransfer$ = toObservable(this.pendingIncomingTransfer);

    readonly movementBlocked = computed<boolean>(() => {
        if (!this.isCtfGame()) return false;

        const pendingTransfer = this.pendingTransfer();
        const selfName = this.selfName();
        if (!pendingTransfer || !selfName) return false;

        return pendingTransfer.initiatorName === selfName;
    });

    sendFlagTransferRequest(targetPlayerName: string): void {
        const game = this.game();
        if (!game) return;

        const payload: FlagTransferRequestPayload = {
            gameId: game.id,
            targetPlayerName,
        };
        this.socketService.emit(SocketEvents.RequestFlagTransfer, payload);
    }

    acceptFlagTransfer(): void {
        this.sendTransferResponse(true);
    }

    refuseFlagTransfer(): void {
        this.sendTransferResponse(false);
    }

    private sendTransferResponse(accepted: boolean): void {
        const game = this.game();
        if (!game) return;

        const payload: FlagTransferResponsePayload = {
            gameId: game.id,
            accepted,
        };
        this.socketService.emit(SocketEvents.RespondFlagTransfer, payload);
    }
}
