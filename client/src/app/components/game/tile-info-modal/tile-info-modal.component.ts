import { DIALOG_DATA } from '@angular/cdk/dialog';
import { Component, computed, inject, Signal } from '@angular/core';
import { OBJECT_TILES_INFO, TERRAIN_TILES_INFO } from '@app/constants/game.constants';
import { ObjectTileInfo } from '@app/interfaces/game/object-tile-info.interface';
import { TerrainTileInfo } from '@app/interfaces/game/terrain-tile-info.interface';
import { GameService } from '@app/services/game/game.service';
import { PlayerService } from '@app/services/player/player.service';
import { GamePageUtils } from '@app/utils/game-page.utils';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Player } from '@common/interface/player.interface';

@Component({
    selector: 'app-tile-info-modal',
    imports: [],
    templateUrl: './tile-info-modal.component.html',
    styleUrl: './tile-info-modal.component.scss',
})
export class TileInfoModalComponent {
    private readonly data = inject(DIALOG_DATA);
    private readonly gameService = inject(GameService);
    private readonly playerService = inject(PlayerService);

    protected readonly game = this.gameService.getGame();

    protected readonly position: Signal<Coordinate> = computed(() => ({ x: this.data.x, y: this.data.y }) as Coordinate);

    protected readonly terrainTileInfo: Signal<TerrainTileInfo | undefined> = computed(() => {
        const map = this.game()?.gameMap;
        const position = this.position();
        if (!map) return undefined;

        const tile = GamePageUtils.getTileAt(map, position);
        if (!tile) return undefined;

        return TERRAIN_TILES_INFO[tile.terrainType];
    });

    protected readonly objectTileInfo: Signal<ObjectTileInfo | undefined> = computed(() => {
        const map = this.game()?.gameMap;
        const position = this.position();
        if (!map) return undefined;

        const tile = GamePageUtils.getTileAt(map, position);
        if (!tile) return undefined;

        const objectType = tile.object?.type;

        if (objectType == null) return undefined;
        return OBJECT_TILES_INFO[objectType];
    });

    protected readonly objectExtraInfo: Signal<string> = computed(() => {
        if (this.startPointOwnerName()) return `de ${this.startPointOwnerName()}`;

        return '';
    });

    protected readonly selfPlayer: Signal<Player | null> = computed(() => {
        const selfPlayerId = this.playerService.getPlayer()?.id;
        if (!selfPlayerId) {
            return null;
        }

        return this.game()?.players.find((player) => player.id === selfPlayerId) ?? null;
    });

    protected readonly isObjectCoolingDown: Signal<boolean> = computed(() => {
        const game = this.game();
        const map = game?.gameMap;
        const position = this.position();
        if (!map) return false;

        const tile = GamePageUtils.getTileAt(map, position);
        if (!tile) return false;

        const object = tile.object;

        if (!object) return false;

        if (!GamePageUtils.isSanctuary(object.type)) {
            return object.cooldown > 0;
        }

        return GamePageUtils.isSanctuaryCoolingDownForPlayerAt(game ?? null, this.selfPlayer(), position);
    });

    protected readonly startPointOwnerName: Signal<string | undefined> = computed(() => {
        const key = GamePageUtils.buildCoordinateKey(this.position());

        const playerAtPosition = this.gameService.startPointOwnerByKeyMap()?.get(key);

        return playerAtPosition?.name;
    });

    protected readonly player: Signal<Player | undefined> = computed(() => {
        const players = this.game()?.players ?? [];
        return this.getPlayerAtPosition(players, this.position());
    });

    protected readonly playerAvatarUrl: Signal<string> = computed(() => {
        return `assets/avatars/cropped/avatar${this.player()?.avatarIndex ?? 0 + 1}.png`;
    });

    private getPlayerAtPosition(players: Player[], position: Coordinate): Player | undefined {
        return players.find((player) => {
            const playerPosition = player.state.position;
            return playerPosition?.x === position.x && playerPosition?.y === position.y;
        });
    }
}
