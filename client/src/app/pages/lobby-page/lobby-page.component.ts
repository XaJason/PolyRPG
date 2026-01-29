import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-game-lobby',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './lobby-page.component.html',
    styleUrls: ['./lobby-page.component.css'],
})
export class GameLobbyComponent {
    constructor(private router: Router) {}

    goToHome(): void {
        this.router.navigate(['/']);
    }
}
