import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { HomeButtonComponent } from '@app/components/home-button/home-button.component';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';

@Component({
    selector: 'app-nav-bar',
    templateUrl: './nav-bar.component.html',
    styleUrl: './nav-bar.component.scss',
    imports: [HomeButtonComponent, MatIconModule, MatTooltipModule],
})
export class NavBarComponent {
    readonly navTitle = input<string>('');
    readonly buttons = input<NavBarButton[]>([]);
    readonly homeButtonOverride = input<NavBarButton>();
    readonly scrollable = input<boolean>(false);

    protected onButtonClick(button: NavBarButton): void {
        button.action();
    }
}
