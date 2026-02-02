import { AfterViewInit, Component, ElementRef, ViewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LoggerService } from '@app/services/logger.service';

@Component({
    selector: 'app-root',
    standalone: true,
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.scss'],
    imports: [RouterOutlet],
})
export class AppComponent implements AfterViewInit {
    @ViewChild('bg') bg?: ElementRef<HTMLVideoElement>;

    constructor(private readonly logger: LoggerService) {}

    ngAfterViewInit(): void {
        const v = this.bg?.nativeElement;
        if (!v) return;

        v.loop = true;
        v.muted = true;

        v.play().catch((err) => {
            this.logger.error('Global background video autoplay failed, waiting for user interaction', err);
            document.addEventListener(
                'click',
                () => {
                    v.play().catch((retryErr) => {
                        this.logger.error('Global background video play after user interaction failed', retryErr);
                    });
                },
                { once: true },
            );
        });
    }
}
