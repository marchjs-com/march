/** What the helper returns for a link preview. */
export type LinkInfo = {
    image?: string;
    siteName?: string;
    title?: string;
    description?: string;
};
/** Matched value of the image type. */
export type ImageValue = {
    kind: 'data';
    mime: string;
    base64: boolean;
} | {
    kind: 'remote' | 'path';
};
/** Matched value of the url type. */
export type UrlValue = {
    url: URL;
};
