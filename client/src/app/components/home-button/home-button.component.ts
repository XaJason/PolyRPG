import { Component, EventEmitter, Output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
    selector: 'app-home-button',
    templateUrl: './home-button.component.html',
    imports: [MatIconModule],
})
export class HomeButtonComponent {
    @Output() homeClick = new EventEmitter<void>();

    onClick(): void {
        this.homeClick.emit();
    }
}
