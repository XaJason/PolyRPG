import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { GameMap, gameMapSchema } from '@app/model/database/game-map';
import { Module, Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { GameMapController } from './controllers/game-map/game-map.controller';
import { GameMapValidationService } from './services/game-map/game-map-validation.service';
import { GameMapService } from './services/game-map/game-map.service';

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
    controllers: [GameMapController],
    providers: [GameMapService, GameMapValidationService, GeneralGateway, Logger],
})
export class AppModule {}
