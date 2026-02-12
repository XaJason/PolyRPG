import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

const DEFAULT_TEAM_NUMBER = 202;
const LOGO_PNG = 'assets/misc/logo-new.png';
const LOGO_SVG = 'assets/misc/logo-new.svg';

@Component({
    selector: 'app-main-page',
    templateUrl: './main-page.component.html',
    styleUrl: './main-page.component.scss',
    imports: [MatIconModule, RouterLink, NgOptimizedImage],
})
export class MainPageComponent implements OnInit {
    readonly teamNumber = DEFAULT_TEAM_NUMBER;
    readonly teamMembers: string[] = [
        'Jean Gabriel Bergeron',
        'Nils Lahaye',
        'Adrien Lesage',
        'Stefanie Lee Milczarek',
        'Christophe Salamé',
        'Jason Xa',
    ];

    logoSrc = LOGO_PNG;

    constructor(private readonly cdr: ChangeDetectorRef) {}

    ngOnInit(): void {
        this.lazyLoadSvgLogo();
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
