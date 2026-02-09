import { Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameSelection } from '@app/interfaces/admin/game-selection.interface';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { MaxPlayers } from '@common/enum/max-players.enum';

@Component({
    selector: 'app-game-modal',
    templateUrl: './game-modal.component.html',
    styleUrl: './game-modal.component.scss',
    imports: [MatIconModule],
})
export class GameModalComponent {
    readonly isVisible = input<boolean>(false);
    readonly confirm = output<GameSelection>();
    readonly cancel = output<void>();

    protected readonly gameType = GameType;
    protected readonly mapSize = MapSize;
    protected readonly maxPlayers = MaxPlayers;
    readonly mapKeys = Object.keys(MapSize) as (keyof typeof MapSize)[];

    protected selectedType: GameType = GameType.Classic;
    protected selectedSizeKey: keyof typeof MapSize = 'Size10X10';

    protected selectType(type: GameType): void {
        if (type === GameType.Ctf) return;
        this.selectedType = type;
    }

    protected selectSize(key: keyof typeof MapSize): void {
        this.selectedSizeKey = key;
    }

    protected onConfirm(): void {
        this.confirm.emit({
            type: this.selectedType,
            size: this.mapSize[this.selectedSizeKey],
        });
    }

    protected onCancel(): void {
        this.cancel.emit();
    }
}
