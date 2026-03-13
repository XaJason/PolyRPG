import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
    selector: 'app-player-stat-entry',
    imports: [MatIconModule],
    templateUrl: './player-stat-entry.component.html',
    styleUrl: './player-stat-entry.component.scss',
})
export class PlayerStatEntryComponent {
    public readonly matIcon = input<string>();
    public readonly textIcon = input<string>();
    public readonly text = input.required<string>();
}
