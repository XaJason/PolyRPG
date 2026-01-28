export interface MapSizeSetting {
    name: string;
    size: number;
    maxStartPoints: number;
    maxSanctuaries: number;
}

export interface Settings {
    mapSize: {
        [key: string]: MapSizeSetting;
    };
    defaultTileType: number;
    maxPreviewImageSizeBytes: number;
}
