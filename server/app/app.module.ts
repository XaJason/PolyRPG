import { GeneralGatewayModule } from '@app/gateways/general/general-gateway.module';
import { GameMap, gameMapSchema } from '@app/model/database/game-map';
import { CacheModule } from '@nestjs/cache-manager';
import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { GameMapController } from './controllers/game-map/game-map.controller';
import { GameController } from './controllers/game/game.controller';
import { ChatGatewayModule } from './gateways/chat/chat.gateway.module';
import { GameMapValidationService } from './services/game-map/game-map-validation.service';
import { GameMapService } from './services/game-map/game-map.service';
import { SocketEmitService } from './services/socket-emit/socket-emit.service';
import { setupSchemaHooks } from './utils/schema-hooks.utils';
import { GameStoreService } from './services/game/game-store.service';
import { PlayerService } from './services/player/player.service';
import { EventEmitterModule } from '@nestjs/event-emitter';

const DEFAULT_CACHE_TTL = 240; // 4 minutes in seconds

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        EventEmitterModule.forRoot(),
        CacheModule.register({
            ttl: DEFAULT_CACHE_TTL,
        }),
        GeneralGatewayModule,
        ChatGatewayModule,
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
                imports: [SocketEmitService],
                useFactory: (socketEmit: SocketEmitService) => setupSchemaHooks(gameMapSchema, socketEmit),
                inject: [SocketEmitService],
            },
        ]),
    ],
    controllers: [GameMapController, GameController],
    providers: [GameMapService, GameMapValidationService, GameStoreService, PlayerService, SocketEmitService, Logger],
})
export class AppModule {}
