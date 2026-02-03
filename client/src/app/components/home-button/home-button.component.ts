import { Component, EventEmitter, Output } from '@angular/core';

@Component({
    selector: 'app-home-button',
    templateUrl: './home-button.component.html',
    styleUrls: ['./home-button.component.scss'],
    standalone: true,
})
export class HomeButtonComponent {
    @Output() homeClick = new EventEmitter<void>();

    onClick(): void {
        this.homeClick.emit();
    }
}