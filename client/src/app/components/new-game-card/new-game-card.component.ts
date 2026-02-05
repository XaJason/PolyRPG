import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameMapInfo } from '@common/interface/game-map.interface';

@Component({
    selector: 'app-new-game-card',
    standalone: true,
    imports: [CommonModule, MatIconModule],
    templateUrl: './new-game-card.component.html',
    styleUrls: ['./new-game-card.component.scss'],
})
export class NewGameCardComponent {
    @Input({ required: true }) game!: GameMapInfo;
    @Input() imageUrl = '';
    @Input() isHovered = false;
    @Input() clickable = true;

    @Output() hover = new EventEmitter<string>();
    @Output() leave = new EventEmitter<void>();
    @Output() select = new EventEmitter<string>();

    onMouseEnter(): void {
        this.hover.emit(this.game.id);
    }

    onMouseLeave(): void {
        this.leave.emit();
    }

    onClick(): void {
        if (this.clickable) {
            this.select.emit(this.game.id);
        }
    }
}
