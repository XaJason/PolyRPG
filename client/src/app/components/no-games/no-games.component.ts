import { Component, Input } from '@angular/core';

@Component({
    selector: 'app-no-games',
    templateUrl: './no-games.component.html',
    styleUrls: ['./no-games.component.scss'],
})
export class NoGamesComponent {
    @Input() message: string = 'Aucune partie disponible pour le moment';
}
