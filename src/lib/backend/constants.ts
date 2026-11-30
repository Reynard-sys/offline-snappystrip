export const TEMP_MEDIA_TTL_HOURS = 12;
export const TEMP_IMAGE_TTL_HOURS = TEMP_MEDIA_TTL_HOURS;
export const TEMP_VIDEO_TTL_HOURS = TEMP_MEDIA_TTL_HOURS;
export const TEMP_EMAIL_JOB_TTL_HOURS = TEMP_MEDIA_TTL_HOURS;
export const PERSISTENT_DOWNLOAD_LINK_TTL_HOURS = 48;
export const SIGNED_DOWNLOAD_TTL_SECONDS = 60 * 10;
export const SIGNED_UPLOAD_TTL_SECONDS = 60 * 10;
export const DOWNLOAD_SESSION_TTL_SECONDS = TEMP_MEDIA_TTL_HOURS * 60 * 60;
export const ASSET_SESSION_TTL_SECONDS = 60 * 30;

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_FINAL_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const MAX_EMAIL_VIDEO_ATTACHMENT_BYTES = 15 * 1024 * 1024;
export const MAX_EMAIL_TOTAL_ATTACHMENT_BYTES = 18 * 1024 * 1024;
export const MAX_CUSTOM_DESIGN_BYTES = 12 * 1024 * 1024;

export const MAX_EMAILS_PER_DOWNLOAD_SESSION = 2;
export const MAX_DOWNLOAD_LINKS_PER_ASSET_PER_HOUR = 20;

export const FINAL_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const VIDEO_MIME_TYPES = ["video/webm", "video/mp4"] as const;
export const CUSTOM_DESIGN_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
