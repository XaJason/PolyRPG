import { Component, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameStyle } from '@common/enum/game-style.enum';

@Component({
    selector: 'app-virtual-player-modal',
    templateUrl: './virtual-player-modal.component.html',
    styles: `@use 'modal';`,
    imports: [MatIconModule],
})
export class VirtualPlayerModalComponent {
    readonly confirm = output<GameStyle>();
    readonly cancel = output<void>();

    protected readonly gameStyleEnum = GameStyle;
    protected selectedStyle: GameStyle = GameStyle.Offensive;

    protected selectStyle(style: GameStyle): void {
        this.selectedStyle = style;
    }

    protected onConfirm(): void {
        this.confirm.emit(this.selectedStyle);
    }

    protected onCancel(): void {
        this.cancel.emit();
    }
}
