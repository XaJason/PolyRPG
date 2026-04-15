import { Dialog, DialogModule, DialogRef } from '@angular/cdk/dialog';
import { ConnectedPosition, FlexibleConnectedPositionStrategy, Overlay } from '@angular/cdk/overlay';
import { Component, computed, inject, input, OnDestroy, output } from '@angular/core';
import { TileInfoModalComponent } from '@app/components/game/tile-info-modal/tile-info-modal.component';
import { TILE_INFO_MODAL_CONFIG } from '@app/constants/game-tile-area.constants';
import { OBJECT_TILES_INFO, TERRAIN_TILES_INFO } from '@app/constants/game.constants';
import { Team } from '@app/enums/team.enum';
import { GameService } from '@app/services/game/game.service';
import { PlayerService } from '@app/services/player/player.service';
import { GamePageUtils } from '@app/utils/game-page.utils';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Player, TeamNumber } from '@common/interface/player.interface';
import { MapObject } from '@common/interface/tile.interface';

interface PlayerTileInfo {
    avatarUrl: string;
    isSelf: boolean;
    teamIndex?: TeamNumber;
}

// AI Declaration: The modal positioning logic based on CDK Overlay was recommended and mostly implemented by AI
@Component({
    selector: 'app-game-tile-area',
    imports: [DialogModule],
    templateUrl: './game-tile-area.component.html',
    styleUrl: './game-tile-area.component.scss',
    // eslint-disable-next-line @typescript-eslint/naming-convention -- This naming convention is that of the browser, and its case cannot be modified
    host: { '(document:pointerdown)': 'onDocumentPointerDown($event)' },
})
export class GameTileAreaComponent implements OnDestroy {
    private readonly gameService = inject(GameService);
    private readonly playerService = inject(PlayerService);
    private readonly overlay = inject(Overlay);
    private readonly dialog = inject(Dialog);

    readonly map = input<GameMap>();
    readonly isPreTurn = input<boolean>(false);
    readonly isSelfInTurn = input<boolean>(false);
    readonly possibleMoves = input<Coordinate[]>();
    readonly players = input<Player[]>();
    readonly isActionModeActive = input<boolean>(false);
    readonly actionTargetTiles = input<Coordinate[]>([]);
    readonly tileClick = output<Coordinate>();

    private tileInfoDialogRef?: DialogRef<unknown, TileInfoModalComponent>;

    protected readonly teamEnum = Team;

    private readonly columnCount = computed(() => this.map()?.tiles[0]?.length ?? 0);

    private readonly playerKeys = computed(() => {
        const columns = this.columnCount();
        return new Map(
            (this.players() ?? [])
                .filter((player): player is Player & { state: { position: Coordinate } } => !!player.state.position && !player.state.hasLeftGame)
                .map((player) => {
                    const position = player.state.position;
                    const key = this.coordinateKey(position, columns);
                    return [key, player];
                }),
        );
    });

    private readonly possibleMoveKeys = computed(() => {
        const columns = this.columnCount();
        const possibleMoves = this.isSelfInTurn() ? this.possibleMoves() ?? [] : [];
        const possibleMoveKeys = new Set(possibleMoves.map((move) => this.coordinateKey(move, columns)));

        const selfPosition = this.getLiveSelfPlayer()?.state.position;
        if (this.isSelfInTurn() && selfPosition) {
            possibleMoveKeys.add(this.coordinateKey(selfPosition, columns));
        }

        return possibleMoveKeys;
    });

    private readonly actionTargetKeys = computed(() => {
        const columns = this.columnCount();
        return new Set((this.actionTargetTiles() ?? []).map((target) => this.coordinateKey(target, columns)));
    });

    protected readonly isCtfGame = computed(() => {
        return this.map()?.gameType === GameType.Ctf;
    });

    protected isPossibleMoveAt(position: Coordinate): boolean {
        const columns = this.columnCount();
        return this.possibleMoveKeys().has(this.coordinateKey(position, columns));
    }

    protected isActionTargetAt(position: Coordinate): boolean {
        const columns = this.columnCount();
        return this.actionTargetKeys().has(this.coordinateKey(position, columns));
    }

    protected isSelfStartPointAt(position: Coordinate): boolean {
        if (!this.isStartPointTile(position)) return false;

        const key = GamePageUtils.buildCoordinateKey(position);

        const playerAtStartPoint = this.gameService.startPointOwnerByKeyMap()?.get(key);
        if (playerAtStartPoint === undefined) return false;

        const selfPlayer = this.playerService.getPlayer();
        if (selfPlayer === null) return false;

        return playerAtStartPoint.id === selfPlayer.id;
    }

    ngOnDestroy(): void {
        this.tileInfoDialogRef?.close();
    }

    getTerrainTextureUrl(terrainType: MapTerrainType): string {
        return TERRAIN_TILES_INFO[terrainType]?.textureUrl ?? '';
    }

    getObjectTextureUrl(object: MapObject, position: Coordinate): string | null {
        const tiledTextures = OBJECT_TILES_INFO[object.type].tiledTextureUrls;

        if (tiledTextures) {
            const origin = object.origin;
            if (!origin) return null;

            return tiledTextures[position.x - origin.y][position.y - origin.x];
        }

        return OBJECT_TILES_INFO[object.type]?.textureUrl ?? '';
    }

    protected getObjectOverlayUrl(position: Coordinate): string | null {
        const tile = GamePageUtils.getTileAt(this.map(), position);
        if (!tile?.object) return null;

        return this.getObjectTextureUrl(tile.object, position);
    }

    protected isObjectCoolingDownAt(position: Coordinate): boolean {
        const tile = GamePageUtils.getTileAt(this.map(), position);
        const object = tile?.object;
        if (!object) return false;

        if (!GamePageUtils.isSanctuary(object.type)) return object.cooldown > 0;

        const game = this.gameService.getGame();
        return GamePageUtils.isSanctuaryCoolingDownForPlayerAt(game(), this.getLiveSelfPlayer(), position);
    }

    private getLiveSelfPlayer(): Player | null {
        const selfPlayerId = this.playerService.getPlayer()?.id;
        if (!selfPlayerId) return null;

        const players = this.players() ?? [];
        return players.find((player) => player.id === selfPlayerId) ?? null;
    }

    protected isStartPointTile(position: Coordinate): boolean {
        if (!this.isCtfGame()) return false;

        const tile = GamePageUtils.getTileAt(this.map(), position);

        return tile?.object?.type === MapObjectType.StartPoint;
    }

    protected getPlayerTileInfoAt(position: Coordinate): PlayerTileInfo | null {
        const columns = this.map()?.tiles[0]?.length ?? 0;
        const player = this.playerKeys().get(this.coordinateKey(position, columns));

        if (player === undefined) return null;

        const avatarUrl = `assets/avatars/cropped/avatar${player.avatarIndex}.png`;
        const selfPlayer = this.playerService.getPlayer();
        const isSelf = selfPlayer?.id === player.id;
        const teamIndex = player.team ?? (isSelf ? selfPlayer?.team : undefined);

        return { avatarUrl, isSelf, teamIndex };
    }

    private coordinateKey(position: Coordinate, columns: number): number {
        return position.y * columns + position.x;
    }

    protected handleRightClick(event: MouseEvent, position: Coordinate): void {
        event.preventDefault();
        const tileElement = event.currentTarget as HTMLElement | null;
        if (!tileElement) return;

        if (!this.gameService.isDebugMode() || !this.isSelfInTurn()) {
            this.showTileInfoModal(position, tileElement);
            return;
        }

        if (this.isPreTurn()) return;

        this.gameService.attemptPlayerTeleport(position);
    }

    private showTileInfoModal(position: Coordinate, tileElement: HTMLElement): void {
        const positionStrategy = this.createTileInfoPositionStrategy(tileElement);

        this.tileInfoDialogRef?.close();
        this.tileInfoDialogRef = this.dialog.open(TileInfoModalComponent, {
            data: position,
            hasBackdrop: false,
            panelClass: TILE_INFO_MODAL_CONFIG.panelClass,
            positionStrategy,
        });

        this.tileInfoDialogRef.closed.subscribe(() => {
            this.tileInfoDialogRef = undefined;
        });
    }

    protected onDocumentPointerDown(event: PointerEvent): void {
        if (!this.tileInfoDialogRef) return;

        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest(`.${TILE_INFO_MODAL_CONFIG.panelClass}`)) return;

        this.tileInfoDialogRef.close();
    }

    private createTileInfoPositionStrategy(tileElement: HTMLElement): FlexibleConnectedPositionStrategy {
        // Note: This is how CDK Overlay is configured. The chained calls are unavoidable.
        return this.overlay
            .position()
            .flexibleConnectedTo(tileElement)
            .withPositions(this.getTileInfoPositions())
            .withViewportMargin(TILE_INFO_MODAL_CONFIG.marginPx)
            .withPush(true);
    }

    private getTileInfoPositions(): ConnectedPosition[] {
        return [
            { originX: 'center', originY: 'center', overlayX: 'start', overlayY: 'top' },
            { originX: 'end', originY: 'center', overlayX: 'start', overlayY: 'center', offsetX: TILE_INFO_MODAL_CONFIG.marginPx / 2 },
            { originX: 'start', originY: 'center', overlayX: 'end', overlayY: 'center', offsetX: -TILE_INFO_MODAL_CONFIG.marginPx / 2 },
            { originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom', offsetY: -TILE_INFO_MODAL_CONFIG.marginPx / 2 },
            { originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top', offsetY: TILE_INFO_MODAL_CONFIG.marginPx / 2 },
        ];
    }

    protected onTileClick(position: Coordinate): void {
        this.tileClick.emit(position);
    }
}
