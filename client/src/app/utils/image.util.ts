export const loadImage = (url: string): Promise<HTMLImageElement> => {
    return new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => resolve(image); // Resolve even on error to prevent blocking Promise.all
        image.src = url;
    });
};
