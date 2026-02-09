import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { GameInfoPillsComponent } from '@app/components/game-info-pills/game-info-pills.component';

@Component({
    selector: 'app-new-game-card',
    imports: [CommonModule, MatIconModule, GameInfoPillsComponent],
    templateUrl: './new-game-card.component.html',
    styleUrl: './new-game-card.component.scss',
})
export class NewGameCardComponent {
    readonly game = input.required<GameMapInfo>();
    readonly imageUrl = input<string>('');
    readonly isHovered = input(false);
    readonly clickable = input(true);

    @Output() hover = new EventEmitter<string>();
    @Output() leave = new EventEmitter<void>();
    @Output() select = new EventEmitter<string>();

    onMouseEnter(): void {
        this.hover.emit(this.game().id);
    }

    onMouseLeave(): void {
        this.leave.emit();
    }

    onClick(): void {
        if (this.clickable()) {
            this.select.emit(this.game().id);
        }
    }
}
