import { MAP_PREVIEW_STATIC_ROOT_DIR } from '@app/constants/map-preview.constants';
import { GameMapPreviewService } from '@app/services/game-map/game-map-preview.service';
import { GAME_ASSETS_ROOT } from '@app/utils/game-assets/game-assets-path.utils';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { existsSync, readdirSync } from 'fs';
import { mkdir } from 'fs/promises';
import { resolve } from 'path';

@Injectable()
export class GameMapPreviewStartupService implements OnApplicationBootstrap {
    private readonly logger = new Logger(GameMapPreviewStartupService.name);

    constructor(private readonly gameMapPreviewService: GameMapPreviewService) {}

    async onApplicationBootstrap(): Promise<void> {
        this.validateGameAssetsAccessible();
        await this.ensurePreviewOutputDirectoryExists();
        await this.regenerateMissingPreviews();
    }

    private validateGameAssetsAccessible(): void {
        if (!existsSync(GAME_ASSETS_ROOT)) {
            this.logger.error(`Game assets root does NOT exist: ${GAME_ASSETS_ROOT}. Preview generation will fail.`);
            return;
        }

        const tilesDir = resolve(GAME_ASSETS_ROOT, 'tiles');
        if (!existsSync(tilesDir)) {
            this.logger.error(`Tiles directory does NOT exist: ${tilesDir}. Preview generation will fail.`);
            return;
        }

        const tileFiles = readdirSync(tilesDir);
        this.logger.log(`Game assets validated. Tiles directory: ${tilesDir} (${tileFiles.length} files)`);
    }

    private async ensurePreviewOutputDirectoryExists(): Promise<void> {
        const previewOutputDir = resolve(process.cwd(), MAP_PREVIEW_STATIC_ROOT_DIR);
        await mkdir(previewOutputDir, { recursive: true });
    }

    private async regenerateMissingPreviews(): Promise<void> {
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
