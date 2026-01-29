export interface Settings {
    mapSize: {
        [key: string]: {
            name: string;
            size: number;
            maxSpawns: number;
            maxSanctuaries: number;
        }
    };

    maxPreviewImageSizeBytes: number;
}
