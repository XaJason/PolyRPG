import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Log, LogPayload } from '@common/interface/socket-emit-payloads.interface';
import { Subject } from 'rxjs';

interface LogEntry extends Log {
    id: number;
    playersLabel: string;
}

@Injectable({
    providedIn: 'root',
})
export class LogsService {
    private readonly socketService = inject(SocketService);
    private readonly logReceived$ = new Subject<LogPayload>();
    private gameId: string | null = null;
    private logCount = 0;

    private readonly logsSignal = signal<LogEntry[]>([]);
    readonly logs = this.logsSignal.asReadonly();

    constructor() {
        this.socketService.bindToSubject(SocketEvents.Log, this.logReceived$);
        this.logReceived$.pipe(takeUntilDestroyed()).subscribe((payload: LogPayload) => {
            if (!this.gameId || payload.gameId !== this.gameId) {
                return;
            }
            if (!payload.log) {
                return;
            }
            const logEntry: LogEntry = {
                id: this.logCount++,
                ...payload.log,
                time: this.formatTimestamp(payload.log.time),
                playersLabel: (Array.isArray(payload.log.playersInvolved) ? payload.log.playersInvolved : []).join(', '),
            };
            this.logsSignal.update((logs) => [...logs, logEntry]);
        });
    }

    initialize(gameId: string): void {
        if (this.gameId !== gameId) {
            this.gameId = gameId;
            this.logCount = 0;
            this.logsSignal.set([]);
        }
    }

    reset(): void {
        this.gameId = null;
        this.logCount = 0;
        this.logsSignal.set([]);
    }

    private formatTimestamp(isoString: string): string {
        const date = new Date(isoString);
        if (Number.isNaN(date.getTime())) {
            return isoString;
        }
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        const seconds = String(date.getSeconds()).padStart(2, '0');
        return `${hours}:${minutes}:${seconds}`;
    }
}
