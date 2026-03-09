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
    public readonly statIcon = input.required<string>();
    public readonly tooltip = input.required<string>();
    public readonly cubes = input<StatSegment[]>([]);

    public readonly hasBonus = input(false);
    public readonly bonusIcon = input('');
    public readonly bonusTooltip = input<string>('');
    public readonly bonusSelected = input(false);

    public readonly bonusClick = output<void>();
}
