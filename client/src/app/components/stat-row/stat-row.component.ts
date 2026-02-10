import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { StatSegment } from '@app/interfaces/player-page/stat-segment.interface';

@Component({
    selector: 'app-stat-row',
    templateUrl: './stat-row.component.html',
    styleUrls: ['./stat-row.component.scss'],
    imports: [CommonModule, MatIconModule, MatTooltipModule],
})
export class StatRowComponent {
    readonly statIcon = input.required<string>();
    readonly tooltip = input.required<string>();
    readonly cubes = input<StatSegment[]>([]);

    readonly hasBonus = input(false);
    readonly bonusIcon = input('');
    readonly bonusTooltip = input<string>('');
    readonly bonusSelected = input(false);

    readonly bonusClick = output<void>();
}
