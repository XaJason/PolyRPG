import { NgOptimizedImage } from '@angular/common';
import { Component, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
    selector: 'app-main-page',
    templateUrl: './main-page.component.html',
    styleUrl: './main-page.component.scss',
    imports: [MatIconModule, RouterLink, NgOptimizedImage],
})
export class MainPageComponent {
    readonly logoSrc = 'assets/misc/logo-new.svg';
    readonly logoLqSrc = 'assets/misc/logo-new.png';

    protected readonly logoLoaded = signal(false);

    protected markLogoLoaded(): void {
        this.logoLoaded.set(true);
    }
}
