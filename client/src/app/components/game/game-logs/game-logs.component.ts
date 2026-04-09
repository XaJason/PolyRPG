import { afterNextRender, Component, effect, ElementRef, inject, Injector, runInInjectionContext, viewChild } from '@angular/core';
import { LogsService } from '@app/services/game-logs/logs.service';

@Component({
    selector: 'app-game-logs',
    imports: [],
    templateUrl: './game-logs.component.html',
    styleUrl: './game-logs.component.scss',
})
export class GameLogsComponent {
    private readonly logsService = inject(LogsService);
    private readonly injector = inject(Injector);
    private logsContainer = viewChild.required<ElementRef<HTMLDivElement>>('logsContainer');
    private hasScrolledOnInitialRender = false;

    protected readonly logs = this.logsService.logs;

    constructor() {
        effect(() => {
            this.logs();

            runInInjectionContext(this.injector, () => {
                afterNextRender(() => {
                    const logsContainerElement = this.logsContainer().nativeElement;
                    logsContainerElement.scrollTo({
                        top: logsContainerElement.scrollHeight,
                        behavior: this.hasScrolledOnInitialRender ? 'smooth' : 'auto',
                    });
                    this.hasScrolledOnInitialRender = true;
                });
            });
        });
    }
}
