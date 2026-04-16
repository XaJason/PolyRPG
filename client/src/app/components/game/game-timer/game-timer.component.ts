import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
    selector: 'app-game-timer',
    imports: [MatIconModule],
    templateUrl: './game-timer.component.html',
    styleUrl: './game-timer.component.scss',
})
export class GameTimerComponent {
    readonly count = input.required<number>();
}
