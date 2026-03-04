import { Logger, Module } from '@nestjs/common';
import { ChatGateway } from './chat.gateway';

@Module({
    providers: [ChatGateway, Logger],
    exports: [ChatGateway],
})
export class ChatGatewayModule {}
