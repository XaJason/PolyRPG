import { Logger, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GameMap, gameMapSchema } from '@app/model/database/game-map';
import { ChatGateway } from '@app/gateways/chat/chat.gateway';
import { GameMapController } from './controllers/game-map/game-map.controller';
import { GameMapService } from './services/game-map/game-map.service';
import { SettingsController } from './controllers/settings/settings.controller';

import { SettingsService } from './services/settings/settings.service';

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        MongooseModule.forRootAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: async (config: ConfigService) => ({
                uri: config.get<string>('DATABASE_CONNECTION_STRING'), // Loaded from .env
            }),
        }),
        MongooseModule.forFeature([{ name: GameMap.name, schema: gameMapSchema }]),
    ],
    controllers: [GameMapController, SettingsController],
    providers: [ChatGateway, GameMapService, Logger, SettingsService],
})
export class AppModule {}
