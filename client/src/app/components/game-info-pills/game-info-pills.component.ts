import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameType } from '@common/enum/game-type.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';

@Component({
    selector: 'app-game-info-pills',
    imports: [MatIconModule, DatePipe],
    templateUrl: './game-info-pills.component.html',
    styleUrl: './game-info-pills.component.scss',
})
export class GameInfoPillsComponent {
    readonly game = input.required<GameMapInfo>();

    playerCount = input<number>(0);
    readonly playerLimit = input<number>(0);

    protected gameType = GameType;

    readonly isJoinGame = input<boolean>(false);

    protected get gameTypeDisplay(): string {
        switch (this.game().gameType) {
            case GameType.Classic:
                return 'Classique';
            case GameType.Ctf:
                return 'CTF';
            default:
                return 'Inconnu';
        }
    }
}
