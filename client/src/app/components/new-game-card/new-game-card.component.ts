import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameInfoPillsComponent } from '@app/components/game-info-pills/game-info-pills.component';
import { FALLBACK_PREVIEW_IMAGE } from '@app/constants/app.constants';
import { GameMap, GameMapInfo } from '@common/interface/game-map.interface';
import { GameInfo } from '@common/interface/game.interface';

@Component({
    selector: 'app-new-game-card',
    imports: [NgOptimizedImage, MatIconModule, GameInfoPillsComponent],
    templateUrl: './new-game-card.component.html',
    styleUrl: './new-game-card.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewGameCardComponent {
    readonly game = input.required<GameMapInfo | GameMap>();
    readonly gameInfo = input<GameInfo | null>(null);
    readonly imageUrl = input<string>('');
    readonly isHovered = input(false);
    readonly clickable = input(true);

    readonly hover = output<string>();
    readonly leave = output<void>();
    readonly select = output<string>();

    private readonly isJoinGame = computed(() => this.gameInfo() !== null);
    protected readonly overlayIcon = computed(() => (this.isJoinGame() ? 'play_arrow' : 'add_circle'));
    protected readonly overlayText = computed(() => (this.isJoinGame() ? 'Rejoindre la partie' : 'Créer une partie'));
    protected readonly previewUrl = computed(() => this.imageUrl() || this.game().previewUrl || FALLBACK_PREVIEW_IMAGE);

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
