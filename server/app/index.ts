import { AppModule } from '@app/app.module';
import { MAP_PREVIEW_DIRECTORY_NAME, MAP_PREVIEW_STATIC_ROOT_DIR } from '@app/constants/map-preview.constants';
import { ErrorInterceptor } from '@app/interceptors/error.interceptor';
import { Logger, LogLevel, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as express from 'express';
import { join } from 'path';

const bootstrap = async () => {
    const app = await NestFactory.create<NestExpressApplication>(AppModule, {
        logger: splitEnvArray(process.env.LOG_LEVEL, ['error']) as LogLevel[],
    });

    app.set('trust proxy', 1);

    app.use(`/${MAP_PREVIEW_DIRECTORY_NAME}`, express.static(join(process.cwd(), MAP_PREVIEW_STATIC_ROOT_DIR)));
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe());
    app.useGlobalInterceptors(new ErrorInterceptor());
    app.enableCors({
        origin: splitEnvArray(process.env.CORS_ORIGINS, ['http://localhost:4200']),
    });

    const config = new DocumentBuilder()
        .setTitle('Cadriciel Serveur')
        .setDescription('Serveur du projet de base pour le cours de LOG2995')
        .setVersion('1.0.0')
        .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);

    await app.listen(process.env.PORT);
    Logger.log(`Server has started on port ${process.env.PORT}`);
    Logger.debug(`CORS allowed origins: ${process.env.CORS_ORIGINS}`);
    Logger.debug(`Log level: ${process.env.LOG_LEVEL}`);

    process.on('unhandledRejection', (reason, promise) => {
        Logger.error('Unhandled Rejection at:', promise, 'reason:', JSON.stringify(reason));
    });

    process.on('uncaughtException', (error) => {
        Logger.error('Uncaught Exception thrown:', JSON.stringify(error));
    });
};

const splitEnvArray = (envVar: string | undefined, defaultValue: string[]): string[] => {
    return envVar
        ? envVar
              .split(',')
              .map((item) => item.trim())
              .filter(Boolean)
        : defaultValue;
};

bootstrap();
