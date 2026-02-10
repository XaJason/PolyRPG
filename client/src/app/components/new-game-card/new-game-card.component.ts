import { Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameInfoPillsComponent } from '@app/components/game-info-pills/game-info-pills.component';
import { GameMapInfo } from '@common/interface/game-map.interface';

@Component({
    selector: 'app-new-game-card',
    imports: [MatIconModule, GameInfoPillsComponent],
    templateUrl: './new-game-card.component.html',
    styleUrl: './new-game-card.component.scss',
})
export class NewGameCardComponent {
    readonly game = input.required<GameMapInfo>();
    readonly imageUrl = input<string>('');
    readonly isHovered = input(false);
    readonly clickable = input(true);

    readonly hover = output<string>();
    readonly leave = output<void>();
    readonly select = output<string>();

    protected onMouseEnter(): void {
        this.hover.emit(this.game().id);
    }

    protected onMouseLeave(): void {
        this.leave.emit();
    }

    protected onClick(): void {
        if (this.clickable()) {
            this.select.emit(this.game().id);
        }
    }
}
