import { inject, Injectable } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';

@Injectable({
    providedIn: 'root',
})
export class CustomMatIconService {
    private readonly matIconRegistryService = inject(MatIconRegistry);
    private readonly domSanitizerService = inject(DomSanitizer);

    registerIcons(iconNames: string[]) {
        iconNames.forEach((icon) => {
            this.matIconRegistryService.addSvgIcon(icon, this.domSanitizerService.bypassSecurityTrustResourceUrl(`assets/icons/${icon}.svg`));
        });
    }
}
