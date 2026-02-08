import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameSelection } from '@app/interfaces/admin/game-selection.interface';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';

@Component({
    selector: 'app-game-modal',
    templateUrl: './game-modal.component.html',
    styleUrls: ['./game-modal.component.scss'],
    imports: [CommonModule, MatIconModule],
})
export class GameModalComponent {
    @Input() isVisible: boolean = false;
    @Output() confirm = new EventEmitter<GameSelection>();
    @Output() cancel = new EventEmitter<void>();

    protected readonly gameType = GameType;
    protected readonly mapSize = MapSize;
    protected readonly availableSizes: MapSize[] = [MapSize.Size10X10, MapSize.Size15X15, MapSize.Size20X20];

    selectedType: GameType = GameType.Classic;
    selectedSize: MapSize = MapSize.Size10X10;

    protected selectType(type: GameType): void {
        if (type === GameType.Ctf) return;
        this.selectedType = type;
    }

    protected selectSize(size: MapSize): void {
        this.selectedSize = size;
    }

    protected onConfirm(): void {
        this.confirm.emit({
            type: this.selectedType,
            size: this.selectedSize,
        });
    }

    protected onCancel(): void {
        this.cancel.emit();
    }
}
