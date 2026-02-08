import { Component, EventEmitter, Output, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DeleteAction } from '@app/enums/delete-action.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { DeleteActionData } from '@app/interfaces/delete-action-data.interface';
import { GameType } from '@common/enum/game-type.enum';
import { GameInfoPillsComponent } from '@app/components/game-info-pills/game-info-pills.component';

@Component({
    selector: 'app-admin-game-card',
    templateUrl: './admin-game-card.component.html',
    styleUrls: ['./admin-game-card.component.scss'],
    imports: [MatIconModule, MatTooltipModule, GameInfoPillsComponent],
})
export class AdminGameCardComponent {
    readonly game = input.required<GameMapInfo>();
    readonly imageUrl = input<string>('');
    readonly isPendingDelete = input<boolean>(false);

    @Output() edit = new EventEmitter<string>();
    @Output() toggleVisibility = new EventEmitter<GameMapInfo>();

    // AI use declaration. This management was suggested by claude
    @Output() deleteAction = new EventEmitter<DeleteActionData>();

    protected gameType = GameType;

    protected isHovered = false;
    protected readonly action = DeleteAction;

    onEdit(): void {
        this.edit.emit(this.game().id);
    }

    onToggleVisibility(): void {
        this.toggleVisibility.emit(this.game());
    }

    onDeleteAction(selectedAction: DeleteAction): void {
        this.deleteAction.emit({ selectedAction, id: this.game().id });
    }
}
