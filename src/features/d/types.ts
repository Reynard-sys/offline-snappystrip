export type DownloadPreviewViewProps = {
    token: string;
    requestedVideoToken?: string;
    previewUrl: string;
    videoPreviewUrl: string | null;
    isPrimaryVideo: boolean;
    hasPictureAndVideo: boolean;
    expiresAt: string;
    initialRemainingSeconds: number;
    previewPath: string;
};
