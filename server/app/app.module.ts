import { ChatGateway } from '@app/gateways/chat/chat.gateway';
import { GameMap, gameMapSchema } from '@app/model/database/game-map';
import { Logger, Module } from '@nestjs/common';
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
    providers: [ChatGateway, GameMapService, GameMapValidationService, Logger],
})
export class AppModule {}
