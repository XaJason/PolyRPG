export interface ChatMessage {
    id: number;
    user: string;
    text: string;
    time: string;
    isMe?: boolean;
}

export interface RoomMessagePayload {
    roomId: string;
    message: string;
}
