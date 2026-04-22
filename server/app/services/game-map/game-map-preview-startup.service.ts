import { GameMapPreviewService } from '@app/services/game-map/game-map-preview.service';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';

@Injectable()
export class GameMapPreviewStartupService implements OnApplicationBootstrap {
    private readonly logger = new Logger(GameMapPreviewStartupService.name);

    constructor(private readonly gameMapPreviewService: GameMapPreviewService) {}

    async onApplicationBootstrap(): Promise<void> {
        try {
            const summary = await this.gameMapPreviewService.regenerateAllPreviews({ missingOnly: true });
            this.logger.log(
                `Map preview startup scan completed. scanned=${summary.scannedMaps} missing=${summary.missingPreviews} regenerated=${summary.regeneratedPreviews} failures=${summary.failures}`,
            );
        } catch (error) {
            const details = error instanceof Error ? error.message : String(error);
            this.logger.error(`Map preview startup scan failed. Details: ${details}`);
        }
    }
}
