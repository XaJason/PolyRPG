import { Component, HostListener, signal } from '@angular/core';
import { MouseButton } from '@common/enum/mouse-button.enum';

@Component({
    selector: 'app-play-area',
    standalone: true,
    templateUrl: './play-area.component.html',
    styleUrls: ['./play-area.component.scss'],
})
export class PlayAreaComponent {
    buttonPressed = '';
    formattedTime = signal('00:00');
    timerExpired = signal(false);

    @HostListener('keydown', ['$event'])
    buttonDetect(event: KeyboardEvent) {
        this.buttonPressed = event.key;
    }

    mouseHitDetect(event: MouseEvent) {
        if (event.button === MouseButton.Left) {
            // Timer logic to be implemented
        }
    }
}
