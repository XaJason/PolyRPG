import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CustomMatIconService } from '@app/services/custom-mat-icon/custom-mat-icon.service';

const icons = ['d4', 'd6'];

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    imports: [RouterOutlet],
})
export class AppComponent {
    private readonly customMatIconService = inject(CustomMatIconService);

    constructor() {
        this.customMatIconService.registerIcons(icons);
    }
}
