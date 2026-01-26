export interface Settings {
    mapSize: {
        [key: string]: {
            name: string;
            size: number;
            maxSpawns: number;
            maxSanctuaries: number;
        }
    },
    preview: {
        size: number,
        type: string,
        quality: number,
    }
}
