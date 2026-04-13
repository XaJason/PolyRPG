import { Component, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';

@Component({
    selector: 'app-virtual-player-modal',
    templateUrl: './virtual-player-modal.component.html',
    styles: `@use 'modal';`,
    imports: [MatIconModule],
})
export class VirtualPlayerModalComponent {
    readonly confirm = output<VirtualPlayerType>();
    readonly cancel = output<void>();

    protected readonly virtualPlayerTypeEnum = VirtualPlayerType;
    protected selectedVirtualPlayerType: VirtualPlayerType = VirtualPlayerType.Aggressive;

    protected selectVirtualPlayerType(type: VirtualPlayerType): void {
        this.selectedVirtualPlayerType = type;
    }

    protected onConfirm(): void {
        this.confirm.emit(this.selectedVirtualPlayerType);
    }

    protected onCancel(): void {
        this.cancel.emit();
    }
}
