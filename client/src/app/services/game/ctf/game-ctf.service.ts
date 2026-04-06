import { Injectable, computed, inject } from '@angular/core';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import {
    FlagDroppedPayload,
    FlagTransferRequestPayload,
    FlagTransferRequestedPayload,
    FlagTransferResponsePayload,
    FlagTransferredPayload,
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

    private flagTilesCache: Game['gameMap']['tiles'] | null = null;
    private flagPositionCache: Coordinate | null = null;

    readonly flagPosition = computed<Coordinate | null>(() => {
        if (!this.isCtfGame()) {
            this.flagTilesCache = null;
            this.flagPositionCache = null;
            return null;
        }

        const tiles = this.game()?.gameMap.tiles;
        if (!tiles) return null;

        if (tiles === this.flagTilesCache) {
            return this.flagPositionCache;
        }

        let nextFlagPosition: Coordinate | null = null;
        for (let x = 0; x < tiles.length && !nextFlagPosition; x++) {
            const row = tiles[x];
            for (let y = 0; y < row.length; y++) {
                if (row[y].object?.type !== MapObjectType.Flag) continue;

                nextFlagPosition = this.buildStableFlagCoordinate(x, y);
                break;
            }
        }

        this.flagTilesCache = tiles;
        this.flagPositionCache = nextFlagPosition;
        return nextFlagPosition;
    });

    readonly flagHolderName = computed<string | null>(() => {
        if (!this.isCtfGame()) return null;

        const holder = this.players().find((player) => player.state.hasFlag && !player.state.hasLeftGame);
        return holder?.name ?? null;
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

    onFlagDropped(payload: FlagDroppedPayload): void {
        void payload;
    }

    onFlagTransferRequested(payload: FlagTransferRequestedPayload): void {
        void payload;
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

    private buildStableFlagCoordinate(x: number, y: number): Coordinate {
        const cachedCoordinate = this.flagPositionCache;
        if (cachedCoordinate && cachedCoordinate.x === x && cachedCoordinate.y === y) {
            return cachedCoordinate;
        }

        return { x, y };
    }
}
