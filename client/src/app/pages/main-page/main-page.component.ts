import { NgOptimizedImage } from '@angular/common';
import { Component, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { DEFAULT_TEAM_NUMBER } from '@app/constants/app.constants';

@Component({
    selector: 'app-main-page',
    templateUrl: './main-page.component.html',
    styleUrl: './main-page.component.scss',
    imports: [MatIconModule, RouterLink, NgOptimizedImage],
})
export class MainPageComponent {
    readonly teamNumber = DEFAULT_TEAM_NUMBER;
    readonly logoSrc = 'assets/misc/logo-new.svg';
    readonly logoLqSrc = 'assets/misc/logo-new.png';
    readonly avatarsSrc = 'assets/main_page_avatars.svg';
    readonly avatarsLqSrc = 'assets/main_page_avatars.png';

    protected readonly logoLoaded = signal(false);
    protected readonly avatarsLoaded = signal(false);

    readonly teamMembers: string[] = [
        'Jean Gabriel Bergeron',
        'Nils Lahaye',
        'Adrien Lesage',
        'Stefanie Lee Milczarek',
        'Christophe Salamé',
        'Jason Xa',
    ];

    protected markLogoLoaded(): void {
        this.logoLoaded.set(true);
    }

    protected markAvatarsLoaded(): void {
        this.avatarsLoaded.set(true);
    }
}
