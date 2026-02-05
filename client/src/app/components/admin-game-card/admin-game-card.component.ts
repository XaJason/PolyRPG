import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
    selector: 'app-admin-game-card',
    templateUrl: './admin-game-card.component.html',
    styleUrls: ['./admin-game-card.component.scss'],
    standalone: true,
    imports: [CommonModule, MatIconModule, MatTooltipModule],
})
export class AdminGameCardComponent {
    @Input() game!: GameMapInfo;
    @Input() imageUrl: string = '';
    @Input() isPendingDelete: boolean = false;

    @Output() edit = new EventEmitter<string>();
    @Output() toggleVisibility = new EventEmitter<GameMapInfo>();
    @Output() requestDelete = new EventEmitter<string>();
    @Output() confirmDelete = new EventEmitter<string>();
    @Output() cancelDelete = new EventEmitter<string>();

    isHovered = false;

    onEdit(): void {
        this.edit.emit(this.game.id);
    }

    onToggleVisibility(): void {
        this.toggleVisibility.emit(this.game);
    }

    onRequestDelete(): void {
        this.requestDelete.emit(this.game.id);
    }

    onConfirmDelete(): void {
        this.confirmDelete.emit(this.game.id);
    }

    onCancelDelete(): void {
        this.cancelDelete.emit(this.game.id);
    }
}
