import { PreviewFormat } from '@common/enum/preview-format.enum';

export const MAP_PREVIEW_STATIC_ROOT_DIR = 'static/map-previews';
export const MAP_PREVIEW_DIRECTORY_NAME = 'map-previews';
export const MAP_PREVIEW_INITIAL_VERSION = 'pending';

export const MAP_PREVIEW_CACHE_CONTROL_IMMUTABLE = 'public, max-age=31536000, immutable';
export const MAP_PREVIEW_CACHE_MAX_AGE_SECONDS = 31536000;

export const MAP_PREVIEW_MIME_TYPE_TO_FORMAT: Record<string, PreviewFormat> = {
    'image/webp': PreviewFormat.Webp,
    'image/jpeg': PreviewFormat.Jpeg,
    'image/png': PreviewFormat.Png,
};

export const MAP_PREVIEW_ALLOWED_MIME_TYPES = Object.keys(MAP_PREVIEW_MIME_TYPE_TO_FORMAT);
