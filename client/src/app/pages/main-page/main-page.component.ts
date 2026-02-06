import { NgOptimizedImage } from '@angular/common';
import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

const DEFAULT_TEAM_NUMBER = 202;

@Component({
    selector: 'app-main-page',
    standalone: true,
    templateUrl: './main-page.component.html',
    styleUrls: ['./main-page.component.scss'],
    imports: [MatIconModule, RouterLink, NgOptimizedImage],
})
export class MainPageComponent {
    readonly teamNumber = DEFAULT_TEAM_NUMBER;
    readonly teamMembers: string[] = [
        'Jean Gabriel Bergeron',
        'Nils Lahaye',
        'Adrien Lesage',
        'Stefanie Lee Milczarek',
        'Christophe Salamé',
        'Jason Xa',
    ];

    /** Placeholder for future "Joindre une partie" flow; button is disabled until then. */
    onJoinGame(): void {
        // Intentionally empty until join-game is implemented.
    }
}
