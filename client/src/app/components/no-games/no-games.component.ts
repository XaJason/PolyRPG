import { Component, input } from '@angular/core';

@Component({
    selector: 'app-no-games',
    templateUrl: './no-games.component.html',
    styleUrl: './no-games.component.scss',
})
export class NoGamesComponent {
    public readonly message = input<string>('Aucune partie disponible pour le moment');
}
