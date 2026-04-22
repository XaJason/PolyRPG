import { AppModule } from '@app/app.module';
import { GameMapPreviewService } from '@app/services/game-map/game-map-preview.service';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

const logger = new Logger('MapPreviewRebuildScript');

const run = async () => {
    const app = await NestFactory.createApplicationContext(AppModule);

    try {
        const rebuildAll = process.argv.includes('--all');
        const summary = await app.get(GameMapPreviewService).regenerateAllPreviews({ missingOnly: !rebuildAll });

        logger.log(
            `Map preview rebuild completed. mode=${rebuildAll ? 'all' : 'missing-only'} scanned=${summary.scannedMaps} missing=${summary.missingPreviews} regenerated=${summary.regeneratedPreviews} failures=${summary.failures}`,
        );

        process.exitCode = summary.failures > 0 ? 1 : 0;
    } catch (error) {
        const details = error instanceof Error ? error.message : String(error);
        logger.error(`Map preview rebuild failed. Details: ${details}`);
        process.exitCode = 1;
    } finally {
        await app.close();
    }
};

run();
