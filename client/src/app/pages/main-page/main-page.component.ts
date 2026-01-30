import { AfterViewInit, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

const DEFAULT_TEAM_NUMBER = 202;

@Component({
    selector: 'app-main-page',
    templateUrl: './main-page.component.html',
    styleUrls: ['./main-page.component.scss'],
    imports: [MatIconModule, RouterLink],
})
export class MainPageComponent implements OnInit, AfterViewInit {
    @ViewChild('bgVideo') bgVideo?: ElementRef<HTMLVideoElement>;
    readonly teamNumber = DEFAULT_TEAM_NUMBER;
    readonly teamMembers: string[] = [
        'Jean Gabriel Bergeron',
        'Nils Lahaye',
        'Adrien Lesage',
        'Stefanie Lee Milczarek',
        'Christophe Salamé',
        'Jason Xa',
    ];

    ngOnInit(): void {
        // Placeholder
    }

    ngAfterViewInit(): void {
        const videoElement = this.bgVideo?.nativeElement;
        if (videoElement) {
            // Enable proper looping
            videoElement.loop = true;
            videoElement.muted = true;

            // Attempt to play with graceful fallback
            const playPromise = videoElement.play();
            if (playPromise !== undefined) {
                playPromise
                    .then(() => {
                        // playback started
                    })
                    .catch(() => {
                        // Retry play on user interaction
                        document.addEventListener(
                            'click',
                            () => {
                                videoElement.play().catch(() => {
                                    // Silently fail
                                });
                            },
                            { once: true },
                        );
                    });
            }
        }
    }

    /** Placeholder for future "Joindre une partie" flow; button is disabled until then. */
    onJoinGame(): void {
        // Intentionally empty until join-game is implemented.
    }
}
