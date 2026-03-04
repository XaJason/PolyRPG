import { GeneralGatewayModule } from '@app/gateways/general/general-gateway.module';
import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { GameMap, gameMapSchema } from '@app/model/database/game-map';
import { CacheModule } from '@nestjs/cache-manager';
import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { GameMapController } from './controllers/game-map/game-map.controller';
import { GameController } from './controllers/game/game.controller';
import { ChatGateway } from './gateways/chat/chat.gateway';
import { GameMapValidationService } from './services/game-map/game-map-validation.service';
import { GameMapService } from './services/game-map/game-map.service';
import { GameStoreService } from './services/game/game-store.service';
import { PlayerService } from './services/player/player.service';

const DEFAULT_CACHE_TTL = 240; // 4 minutes in seconds

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        CacheModule.register({
            ttl: DEFAULT_CACHE_TTL,
        }),
        GeneralGatewayModule,
        MongooseModule.forRootAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: async (config: ConfigService) => ({
                uri: config.get<string>('DATABASE_CONNECTION_STRING'), // Loaded from .env
            }),
        }),
        MongooseModule.forFeatureAsync([
            {
                name: GameMap.name,
                imports: [GeneralGatewayModule],
                useFactory: (generalGateway: GeneralGateway) => setupSchemaHooks(gameMapSchema, generalGateway),
                inject: [GeneralGateway],
            },
        ]),
    ],
    controllers: [GameMapController, GameController],
    providers: [GameMapService, GameMapValidationService, GameStoreService, PlayerService, Logger, ChatGateway],
    providers: [GameMapService, GameMapValidationService, GameStoreService, PlayerService, Logger, ChatGateway],
})
export class AppModule {}
