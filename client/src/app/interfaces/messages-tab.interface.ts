import { MessagesTabValue } from '@app/enums/messages-tab-value.enum';

export interface MessagesTab {
    readonly label: string;
    readonly value: MessagesTabValue;
}
