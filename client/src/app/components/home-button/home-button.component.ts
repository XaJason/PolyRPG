import { Component, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
    selector: 'app-home-button',
    templateUrl: './home-button.component.html',
    imports: [MatIconModule],
})
export class HomeButtonComponent {
    readonly homeClick = output<void>();

    onClick(): void {
        this.homeClick.emit();
    }
}
