import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { GameInfoPillsComponent } from '@app/components/game-info-pills/game-info-pills.component';
import { FALLBACK_PREVIEW_IMAGE } from '@app/constants/app.constants';
import { DeleteAction } from '@app/enums/delete-action.enum';
import { DeleteActionData } from '@app/interfaces/delete-action-data.interface';
import { GameMapInfo } from '@common/interface/game-map.interface';

@Component({
    selector: 'app-admin-game-card',
    templateUrl: './admin-game-card.component.html',
    styleUrl: './admin-game-card.component.scss',
    imports: [NgOptimizedImage, MatIconModule, MatTooltipModule, GameInfoPillsComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminGameCardComponent {
    readonly game = input.required<GameMapInfo>();
    readonly imageUrl = input<string>('');
    readonly isPendingDelete = input<boolean>(false);

    readonly edit = output<string>();
    readonly toggleVisibility = output<GameMapInfo>();

    // AI use declaration. This management was suggested by claude
    readonly deleteAction = output<DeleteActionData>();

    protected isHovered = false;
    protected readonly action = DeleteAction;
    protected readonly previewUrl = computed(() => this.imageUrl() || this.game().previewUrl || FALLBACK_PREVIEW_IMAGE);

    protected onCardClick(): void {
        if (!this.isPendingDelete()) {
            this.edit.emit(this.game().id);
        }
    }

    protected onCardKeydown(event: Event): void {
        event.preventDefault();
        this.onCardClick();
    }

    protected onEdit(event: MouseEvent): void {
        event.stopPropagation();
        this.edit.emit(this.game().id);
    }

    protected onToggleVisibility(event: MouseEvent): void {
        event.stopPropagation();
        this.toggleVisibility.emit(this.game());
    }

    protected onDeleteAction(selectedAction: DeleteAction, event: MouseEvent): void {
        event.stopPropagation();
        this.deleteAction.emit({ selectedAction, id: this.game().id });
    }
}
