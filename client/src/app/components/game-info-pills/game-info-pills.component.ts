import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { InfoPillComponent } from '@app/components/info-pill/info-pill.component';
import { GameType } from '@common/enum/game-type.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { GameInfo } from '@common/interface/game.interface';

@Component({
    selector: 'app-game-info-pills',
    imports: [MatIconModule, DatePipe, InfoPillComponent],
    templateUrl: './game-info-pills.component.html',
    styleUrl: './game-info-pills.component.scss',
})
export class GameInfoPillsComponent {
    public readonly game = input.required<GameMapInfo>();
    public readonly gameInfo = input<GameInfo | null>(null);

    protected gameType = GameType;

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
