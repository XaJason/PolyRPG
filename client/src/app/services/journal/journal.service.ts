import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { JournalLog, JournalLogPayload } from '@common/interface/socket-emit-payloads.interface';
import { Subject } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class JournalService {
    private readonly socketService = inject(SocketService);
    private readonly journalLogReceived$ = new Subject<JournalLogPayload>();
    private gameId: string | null = null;

    private readonly logsSignal = signal<JournalLog[]>([]);
    readonly logs = this.logsSignal.asReadonly();

    constructor() {
        this.socketService.bindToSubject(SocketEvents.JournalLog, this.journalLogReceived$);
        this.journalLogReceived$.pipe(takeUntilDestroyed()).subscribe((payload: JournalLogPayload) => {
            const logEntry: JournalLog = {
                text: payload.log.text,
                playersInvolved: payload.log.playersInvolved,
                time: this.formatTimestamp(payload.log.time),
            };
            this.logsSignal.update((logs) => [...logs, logEntry]);
        });
    }

    initialize(gameId: string): void {
        if (this.gameId !== gameId) {
            this.gameId = gameId;
            this.logsSignal.set([]);
        }
    }

    reset(): void {
        this.gameId = null;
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
