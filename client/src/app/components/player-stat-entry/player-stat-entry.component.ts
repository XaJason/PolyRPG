import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
    selector: 'app-player-stat-entry',
    imports: [MatIconModule],
    templateUrl: './player-stat-entry.component.html',
    styleUrl: './player-stat-entry.component.scss',
})
export class PlayerStatEntryComponent {
    readonly svgIcon = input<string>();
    readonly matIcon = input<string>();
    readonly textIcon = input<string>();
    readonly text = input.required<string>();
}
