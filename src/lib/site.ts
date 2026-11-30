export const SITE_NAME = "SnappyStrip";
export const SITE_URL = "https://www.snappystrip.app";
export const SITE_DESCRIPTION =
  "Create photo strips with SnappyStrip, a free online photobooth. Take or upload photos, customize layouts and designs, then download, email, or share by QR.";

export function absoluteUrl(path = "/") {
  return new URL(path, `${SITE_URL}/`).toString();
}
