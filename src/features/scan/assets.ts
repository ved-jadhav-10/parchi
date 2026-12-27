/** Where the build puts the reader's own files (see vite.config.ts). Same site, never a CDN. */
export const vendor = (path: string) => new URL(`${import.meta.env.BASE_URL}vendor/${path}`, location.href).href

/** Core, worker and English data as sent over the network, rounded up. Shown before the first photo scan. */
export const OCR_DOWNLOAD_MB = 5
