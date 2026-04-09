import { FullGame } from '@app/model/schema/full-game.interface';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { MILLISECONDS_PER_SECOND } from '@common/constants';
import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class WinnerService {
    private readonly logger = new Logger(WinnerService.name);

    constructor(
        private readonly socketEmitService: SocketEmitService,
        private readonly gameStoreService: GameStoreService,
    ) {}

    handleGameOver(fullGame: FullGame, winnerPlayerIds: string[]): void {
        if (fullGame.startedAtMs) {
            fullGame.endedAtMs = Date.now();
            fullGame.stats.durationInSeconds = Math.max(0, Math.floor((fullGame.endedAtMs - fullGame.startedAtMs) / MILLISECONDS_PER_SECOND));
        }

        try {
            this.socketEmitService.emitGameOver(fullGame.id, {
                winnerPlayerIds,
                durationInSeconds: fullGame.stats.durationInSeconds ?? 0,
                endedAtMs: fullGame.endedAtMs,
            });
        } catch (err) {
            this.logger.error("Échec de l'émission de fin de partie", err as Error);
        }

        try {
            this.gameStoreService.clearFinishedGame(fullGame.id);
        } catch (err) {
            this.logger.error('Échec du nettoyage de la partie terminée', err as Error);
        }
    }
}
