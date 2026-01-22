import { ApiProperty } from '@nestjs/swagger';
import { Message as IMessage } from '@common/interface/message.interface';

export class Message implements IMessage {
    @ApiProperty({ example: 'Mon Message' })
    title: string;
    @ApiProperty({ example: 'Je suis envoyé à partir de la documentation!' })
    body: string;
}
