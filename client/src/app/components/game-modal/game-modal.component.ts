import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { MatIconModule } from '@angular/material/icon';

export interface GameSelection {
    type: GameType;
    size: MapSize;
}

@Component({
    selector: 'app-game-modal',
    templateUrl: './game-modal.component.html',
    styleUrls: ['./game-modal.component.scss'],
    standalone: true,
    imports: [CommonModule, MatIconModule],
})
export class GameModalComponent {
    @Input() isVisible: boolean = false;
    @Output() confirm = new EventEmitter<GameSelection>();
    @Output() cancel = new EventEmitter<void>();

    selectedType: GameType = GameType.Classic;
    selectedSize: MapSize = MapSize.Size10X10;

    gameType = GameType;
    mapSize = MapSize;

    availableSizes: MapSize[] = [
        MapSize.Size10X10,
        MapSize.Size15X15,
        MapSize.Size20X20,
    ];

    selectType(type: GameType): void {
        this.selectedType = type;
    }

    selectSize(size: MapSize): void {
        this.selectedSize = size;
    }

    onConfirm(): void {
        this.confirm.emit({
            type: this.selectedType,
            size: this.selectedSize,
        });
    }

    onCancel(): void {
        this.cancel.emit();
    }
}