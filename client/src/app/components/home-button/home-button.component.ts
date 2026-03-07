import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { NavigationService } from '@app/services/navigation/navigation.service';

@Component({
    selector: 'app-home-button',
    templateUrl: './home-button.component.html',
    imports: [MatIconModule],
})
export class HomeButtonComponent {
    private navigationService = inject(NavigationService);

    protected onClick(): void {
        this.navigationService.goHome();
    }
}
