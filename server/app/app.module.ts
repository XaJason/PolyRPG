import { Logger, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GameMap, gameMapSchema } from '@app/model/database/game-map';
import { DateController } from '@app/controllers/date/date.controller';
import { DateService } from '@app/services/date/date.service';
import { ChatGateway } from '@app/gateways/chat/chat.gateway';
import { ExampleService } from '@app/services/example/example.service';
import { ExampleController } from '@app/controllers/example/example.controller';
import { GameMapController } from './controllers/game-map/game-map.controller';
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
    controllers: [DateController, ExampleController, GameMapController],
    providers: [ChatGateway, DateService, ExampleService, GameMapService, Logger],
})
export class AppModule {}
