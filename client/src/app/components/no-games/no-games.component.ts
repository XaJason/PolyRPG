import { Component, input } from '@angular/core';

@Component({
    selector: 'app-no-games',
    templateUrl: './no-games.component.html',
    styleUrl: './no-games.component.scss',
})
export class NoGamesComponent {
    readonly message = input<string>(`Aucun jeu n'est disponible pour le moment`);
}
