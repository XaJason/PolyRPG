import { Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { GameInfoPillsComponent } from '@app/components/game-info-pills/game-info-pills.component';
import { DeleteAction } from '@app/enums/delete-action.enum';
import { DeleteActionData } from '@app/interfaces/delete-action-data.interface';
import { GameType } from '@common/enum/game-type.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';

@Component({
    selector: 'app-admin-game-card',
    templateUrl: './admin-game-card.component.html',
    styleUrl: './admin-game-card.component.scss',
    imports: [MatIconModule, MatTooltipModule, GameInfoPillsComponent],
})
export class AdminGameCardComponent {
    public readonly game = input.required<GameMapInfo>();
    public readonly imageUrl = input<string>('');
    public readonly isPendingDelete = input<boolean>(false);

    public readonly edit = output<string>();
    public readonly toggleVisibility = output<GameMapInfo>();

    // AI use declaration. This management was suggested by claude
    public readonly deleteAction = output<DeleteActionData>();

    protected gameType = GameType;

    protected isHovered = false;
    protected readonly action = DeleteAction;

    protected onEdit(): void {
        this.edit.emit(this.game().id);
    }

    protected onToggleVisibility(): void {
        this.toggleVisibility.emit(this.game());
    }

    protected onDeleteAction(selectedAction: DeleteAction): void {
        this.deleteAction.emit({ selectedAction, id: this.game().id });
    }
}
