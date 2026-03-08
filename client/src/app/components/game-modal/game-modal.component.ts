import { Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameSelection } from '@app/interfaces/admin/game-selection.interface';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { MAP_SIZES_INFOS } from '@common/constants';

@Component({
    selector: 'app-game-modal',
    templateUrl: './game-modal.component.html',
    styleUrl: './game-modal.component.scss',
    imports: [MatIconModule],
})
export class GameModalComponent {
    public readonly isVisible = input<boolean>(false);
    public readonly confirm = output<GameSelection>();
    public readonly cancel = output<void>();

    protected readonly gameType = GameType;
    protected readonly mapSize = MapSize;
    public readonly mapKeys = Object.keys(MapSize) as (keyof typeof MapSize)[];
    protected selectedType: GameType = GameType.Classic;
    protected selectedMapSize: MapSize = MapSize.Size10X10;

    protected selectType(type: GameType): void {
        if (type === GameType.Ctf) return;
        this.selectedType = type;
    }

    protected selectSize(size: MapSize): void {
        this.selectedMapSize = size;
    }

    protected getPlayerInfo(size: MapSize): string {
        const { minPlayers, maxPlayers } = MAP_SIZES_INFOS[size];

        if (minPlayers === maxPlayers) {
            return `${minPlayers} joueurs`;
        }

        return `${minPlayers} - ${maxPlayers} joueurs`;
    }

    protected onConfirm(): void {
        this.confirm.emit({
            type: this.selectedType,
            size: this.selectedMapSize,
        });
    }

    protected onCancel(): void {
        this.cancel.emit();
    }
}
