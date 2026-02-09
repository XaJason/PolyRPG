import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

interface StatSegment {
    isFilled: boolean;
    isBonus: boolean;
}

@Component({
    selector: 'app-stat-row',
    templateUrl: './stat-row.component.html',
    styleUrls: ['./stat-row.component.scss'],
    imports: [CommonModule, MatIconModule, MatTooltipModule],
})
export class StatRowComponent {
    @Input({ required: true }) statIcon = '';
    @Input({ required: true }) tooltip!: string;
    @Input() cubes: StatSegment[] = [];

    @Input() hasBonus = false;
    @Input() bonusIcon = '';
    @Input() bonusTooltip: string = '';
    @Input() bonusSelected = false;

    @Output() bonusClick = new EventEmitter<void>();
}
