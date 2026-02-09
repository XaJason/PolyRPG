import { Component, input } from '@angular/core';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { HomeButtonComponent } from '@app/components/home-button/home-button.component';
import { MatIconModule } from '@angular/material/icon';

@Component({
    selector: 'app-nav-bar',
    templateUrl: './nav-bar.component.html',
    imports: [HomeButtonComponent, MatIconModule],
})
export class NavBarComponent {
    title = input<string>('');
    buttons = input<NavBarButton[]>([]);

    onButtonClick(button: NavBarButton): void {
        button.action();
    }
}
