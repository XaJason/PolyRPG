import { AfterViewInit, Component, ElementRef, ViewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.scss'],
    imports: [RouterOutlet],
})
export class AppComponent implements AfterViewInit {
    @ViewChild('bg') bg?: ElementRef<HTMLVideoElement>;

    ngAfterViewInit(): void {
        const v = this.bg?.nativeElement;
        if (!v) return;

        v.loop = true;
        v.muted = true;

        // Try autoplay; if blocked, start playback on first user interaction
        v.play().catch(() => {
            document.addEventListener('click', () => v.play().catch(() => void 0), { once: true });
        });
    }
}
