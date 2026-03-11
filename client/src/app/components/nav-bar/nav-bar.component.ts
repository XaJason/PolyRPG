import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { HomeButtonComponent } from '@app/components/home-button/home-button.component';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';

@Component({
    selector: 'app-nav-bar',
    templateUrl: './nav-bar.component.html',
    styleUrl: './nav-bar.component.scss',
    imports: [HomeButtonComponent, MatIconModule],
})
export class NavBarComponent {
    public readonly title = input<string>('');
    public readonly buttons = input<NavBarButton[]>([]);
    public readonly homeButtonOverride = input<NavBarButton>();
    public readonly scrollable = input<boolean>(false);

    protected isButtonDisabled(button: NavBarButton): boolean {
        return typeof button.disabled === 'function' ? button.disabled() : !!button.disabled;
    }

    protected onButtonClick(button: NavBarButton): void {
        if (this.isButtonDisabled(button)) {
            return;
        }
        button.action();
    }
}
