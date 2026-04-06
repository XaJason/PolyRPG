import { Injectable, computed, inject } from '@angular/core';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import {
    FlagDroppedPayload,
    FlagTransferRequestPayload,
    FlagTransferRequestedPayload,
    FlagTransferResponsePayload,
    FlagTransferredPayload,
} from '@common/interface/socket-emit-payloads.interface';

@Injectable({
    providedIn: 'root',
})
export class GameCtfService {
    private readonly gameStore = inject(GameStoreService);
    private readonly playerService = inject(PlayerService);
    private readonly socketService = inject(SocketService);

    private readonly game = this.gameStore.getGame();

    readonly flagPosition = computed<Coordinate | null>(() => {
        const game = this.game();
        if (!game || game.gameMap.gameType !== GameType.Ctf) return null;

        for (let x = 0; x < game.gameMap.tiles.length; x++) {
            for (let y = 0; y < game.gameMap.tiles[x].length; y++) {
                const tile = game.gameMap.tiles[x][y];
                if (tile.object?.type !== MapObjectType.Flag) continue;

                return { x, y };
            }
        }

        return null;
    });

    readonly flagHolderName = computed<string | null>(() => {
        const game = this.game();
        if (!game || game.gameMap.gameType !== GameType.Ctf) return null;

        const holder = game.players.find((player) => player.state.hasFlag && !player.state.hasLeftGame);
        return holder?.name ?? null;
    });

    readonly pendingIncomingTransfer = computed<FlagTransferRequestedPayload | null>(() => {
        const game = this.game();
        if (!game || game.gameMap.gameType !== GameType.Ctf) return null;

        const pendingTransfer = game.pendingFlagTransfer;
        const selfName = this.resolveSelfName();
        if (!pendingTransfer || !selfName || pendingTransfer.targetName !== selfName) {
            return null;
        }

        return {
            initiatorName: pendingTransfer.initiatorName,
            direction: pendingTransfer.direction,
        };
    });

    readonly movementBlocked = computed<boolean>(() => {
        const game = this.game();
        if (!game || game.gameMap.gameType !== GameType.Ctf) return false;

        const pendingTransfer = game.pendingFlagTransfer;
        const selfName = this.resolveSelfName();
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

    onFlagDropped(payload: FlagDroppedPayload): void {
        void payload;
    }

    onFlagTransferRequested(payload: FlagTransferRequestedPayload): void {
        void payload;
    }

    onMovementBlocked(): void {
        // Movement blocking is derived from pending transfer state.
    }

    onFlagTransferred(payload: FlagTransferredPayload): void {
        void payload;
    }

    onFlagTransferRefused(): void {
        // Transfer refusal is reflected by pending transfer state clearing.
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

    private resolveSelfName(): string | null {
        const selfId = this.playerService.getPlayer()?.id;
        const game = this.game();
        if (!selfId || !game) return null;

        const self = game.players.find((player) => player.id === selfId);
        return self?.name ?? null;
    }
}
