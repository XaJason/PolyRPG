import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
    selector: 'app-info-pill',
    imports: [MatIconModule],
    templateUrl: './info-pill.component.html',
    styleUrl: './info-pill.component.scss',
})
export class InfoPillComponent {
    readonly matIcon = input.required<string>();
    readonly text = input.required<string>();
}
