import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { JournalLog, JournalLogPayload } from '@common/interface/socket-emit-payloads.interface';
import { Subject } from 'rxjs';

export interface JournalLogEntry extends JournalLog {
    id: number;
    rawTime: string;
}

@Injectable({
    providedIn: 'root',
})
export class LogsService {
    private readonly socketService = inject(SocketService);
    private readonly journalLogReceived$ = new Subject<JournalLogPayload>();
    private gameId: string | null = null;
    private logCount = 0;

    private readonly logsSignal = signal<JournalLogEntry[]>([]);
    readonly logs = this.logsSignal.asReadonly();

    constructor() {
        this.socketService.bindToSubject(SocketEvents.JournalLog, this.journalLogReceived$);
        this.journalLogReceived$.pipe(takeUntilDestroyed()).subscribe((payload: JournalLogPayload) => {
            const logEntry: JournalLogEntry = {
                id: this.logCount++,
                text: payload.log.text,
                playersInvolved: payload.log.playersInvolved,
                rawTime: payload.log.time,
                time: this.formatTimestamp(payload.log.time),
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
        try {
            const date = new Date(isoString);
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        } catch {
            return isoString;
        }
    }
}
