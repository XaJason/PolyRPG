import { AppModule } from '@app/app.module';
import { ErrorInterceptor } from '@app/interceptors/error.interceptor';
import { Logger, LogLevel, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as express from 'express';
import { join } from 'path';

const bootstrap = async () => {
    const app = await NestFactory.create(AppModule, {
        logger: splitEnvArray(process.env.LOG_LEVEL, ['error']) as LogLevel[],
    });
    app.use('/map-previews', express.static(join(process.cwd(), 'static', 'map-previews')));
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
    SwaggerModule.setup('', app, document);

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
              .toLowerCase()
              .split(',')
              .map((item) => item.trim())
        : defaultValue;
};

bootstrap();
