import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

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
export class MainPageComponent implements OnInit {
    logoSrc = LOGO_PNG;

    constructor(private readonly cdr: ChangeDetectorRef) {}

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
