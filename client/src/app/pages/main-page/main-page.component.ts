import { NgOptimizedImage } from '@angular/common';
import { Component } from '@angular/core';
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
    public readonly teamNumber = DEFAULT_TEAM_NUMBER;
    public readonly teamMembers: string[] = [
        'Jean Gabriel Bergeron',
        'Nils Lahaye',
        'Adrien Lesage',
        'Stefanie Lee Milczarek',
        'Christophe Salamé',
        'Jason Xa',
    ];
}
