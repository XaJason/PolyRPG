export interface Settings {
    mapSize: {
        [key: string]: {
            name: string;
            size: number;
            maxStartPoints: number;
            maxSanctuaries: number;
        }
    };

    maxPreviewImageSizeBytes: number;
}
