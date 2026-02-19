import { GeneralGatewayModule } from '@app/gateways/general/general-gateway.module';
import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { GameMap, gameMapSchema } from '@app/model/database/game-map';
import { Module, Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { GameMapController } from './controllers/game-map/game-map.controller';
import { GameMapValidationService } from './services/game-map/game-map-validation.service';
import { GameMapService } from './services/game-map/game-map.service';
import { setupSchemaHooks } from './utils/schema-hooks.utils';
import { GameController } from './controllers/game/game.controller';
import { GameStoreService } from './services/game/game-store.service';
import { PlayerService } from './services/player/player.service';
import { CacheModule } from '@nestjs/cache-manager';

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        CacheModule.register(),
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
    providers: [GameMapService, GameMapValidationService, GameStoreService, PlayerService, Logger],
})
export class AppModule {}
