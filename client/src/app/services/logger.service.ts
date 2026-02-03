import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';

export interface LogEntry {
    level: 'error' | 'warn';
    message: string;
    context?: unknown;
    timestamp: number;
}

@Injectable({
    providedIn: 'root',
})
export class LoggerService {
    private readonly logEntries: LogEntry[] = [];
    private readonly log$ = new Subject<LogEntry>();
    private readonly maxEntries = 500;

    /** Observable stream of log entries. Subscribe to display, forward, or persist logs. */
    get logs(): Observable<LogEntry> {
        return this.log$;
    }

    /** Recent log entries (e.g. for a dev panel or error reporting). */
    getEntries(): LogEntry[] {
        return [...this.logEntries];
    }

    error(message: string, context?: unknown): void {
        this.append('error', message, context);
    }

    warn(message: string, context?: unknown): void {
        this.append('warn', message, context);
    }

    private append(level: LogEntry['level'], message: string, context?: unknown): void {
        const entry: LogEntry = { level, message, context, timestamp: Date.now() };
        this.logEntries.push(entry);
        if (this.logEntries.length > this.maxEntries) {
            this.logEntries.shift();
        }
        this.log$.next(entry);
    }
}
