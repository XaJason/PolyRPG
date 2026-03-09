import { Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameInfoPillsComponent } from '@app/components/game-info-pills/game-info-pills.component';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { GameInfo } from '@common/interface/game.interface';

@Component({
    selector: 'app-new-game-card',
    imports: [MatIconModule, GameInfoPillsComponent],
    templateUrl: './new-game-card.component.html',
    styleUrl: './new-game-card.component.scss',
})
export class NewGameCardComponent {
    public readonly game = input.required<GameMapInfo>();
    public readonly gameInfo = input<GameInfo | null>(null);
    public readonly imageUrl = input<string>('');
    public readonly isHovered = input(false);
    public readonly clickable = input(true);

    public readonly hover = output<string>();
    public readonly leave = output<void>();
    public readonly select = output<string>();

    protected readonly isJoinGame = computed(() => this.gameInfo() !== null);
    protected readonly overlayIcon = computed(() => (this.isJoinGame() ? 'play_arrow' : 'add_circle'));
    protected readonly overlayText = computed(() => (this.isJoinGame() ? 'Rejoindre la partie' : 'Créer une partie'));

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
