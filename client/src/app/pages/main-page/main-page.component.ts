import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { LoggerService } from '@app/services/logger.service';

const DEFAULT_TEAM_NUMBER = 202;
const LOGO_PNG = 'assets/misc/logo.png';
const LOGO_SVG = 'assets/misc/logo.svg';

@Component({
    selector: 'app-main-page',
    standalone: true,
    templateUrl: './main-page.component.html',
    styleUrls: ['./main-page.component.scss'],
    imports: [MatIconModule, RouterLink],
})
export class MainPageComponent implements OnInit, AfterViewInit {
    @ViewChild('bgVideo') bgVideo?: ElementRef<HTMLVideoElement>;

    logoSrc = LOGO_PNG;

    constructor(
        private readonly logger: LoggerService,
        private readonly cdr: ChangeDetectorRef,
    ) {}

    ngOnInit(): void {
        this.lazyLoadSvgLogo();
    }
    readonly teamNumber = DEFAULT_TEAM_NUMBER;
    readonly teamMembers: string[] = [
        'Jean Gabriel Bergeron',
        'Nils Lahaye',
        'Adrien Lesage',
        'Stefanie Lee Milczarek',
        'Christophe Salamé',
        'Jason Xa',
    ];

    ngAfterViewInit(): void {
        const videoElement = this.bgVideo?.nativeElement;
        if (videoElement) {
            videoElement.loop = true;
            videoElement.muted = true;

            const playPromise = videoElement.play();
            if (playPromise !== undefined) {
                playPromise
                    .then(() => {
                        // Dynamic background video playback started
                    })
                    .catch((err) => {
                        this.logger.error('Dynamic background video autoplay failed, waiting for user interaction', err);
                        document.addEventListener(
                            'click',
                            () => {
                                videoElement.play().catch((retryErr) => {
                                    this.logger.error('Dynamic background video play after user interaction failed', retryErr);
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

    private lazyLoadSvgLogo(): void {
        const img = new Image();
        img.onload = () => {
            this.logoSrc = LOGO_SVG;
            this.cdr.detectChanges();
        };
        img.src = LOGO_SVG;
    }
}
