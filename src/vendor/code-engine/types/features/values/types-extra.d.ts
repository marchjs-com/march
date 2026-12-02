export type PercentValue = {
    n: number;
    decimals: number;
    sep: string;
};
export type RatioValue = {
    w: number;
    h: number;
    sep: string;
};
export type GradientStop = {
    color: string;
    pos: number | null;
    unit: string;
    pos2: string;
};
export type GradientHead = {
    head: string;
    stops: GradientStop[];
};
export type GradientValue = GradientHead & {
    repeating: boolean;
    kind: string;
};
/** A CSS length: number, unit, decimals. */
export type Len = {
    n: number;
    u: string;
    d?: number;
};
export type Shadow = {
    inset: boolean;
    x: Len;
    y: Len;
    blur: Len | null;
    spread: Len | null;
    color: string;
    colorFirst: boolean;
};
export type ShadowValue = {
    shadows: Shadow[];
    text: boolean;
};
export type RadiusValue = {
    corners: Len[];
};
export type WeightValue = {
    w: number;
    keyword: string | null;
};
export type FamilyValue = {
    families: string[];
};
export type GridValue = {
    tracks: string[];
    axis: string;
};
export type PathValue = {
    d: string;
};
export type RegexValue = {
    source: string;
    flags: string;
};
export type CronValue = {
    fields: string[];
    macro: string | null;
};
export type ZoneValue = {
    zone: string;
};
export type LocaleValue = {
    tag: string;
    region: string;
};
/** A number with a unit (Hz, bpm). */
export type FreqValue = {
    n: number;
    sep: string;
    unit: string;
    decimals: number;
};
export type CodePointValue = {
    cp: number;
};
export type EmailValue = {
    address: string;
};
export type PhoneValue = {
    raw: string;
};
export type IpValue = {
    v: 4;
    n: number;
} | {
    v: 6;
};
export type CidrValue = {
    cidr: string;
};
export type ContrastValue = {
    fg: string;
    bg: string;
};
export type TransformValue = {
    css: string;
    fn: string;
};
export type CoordValue = {
    lat: number;
    lng: number;
    sep: string;
    dLat: number;
    dLng: number;
};
export declare const EXTRA_PHRASES: {
    tr: {
        type_percent: string;
        type_aspectRatio: string;
        type_gradient: string;
        type_shadow: string;
        type_borderRadius: string;
        type_fontWeight: string;
        type_fontFamily: string;
        type_gridTemplate: string;
        type_svgPath: string;
        type_regex: string;
        type_cron: string;
        type_timezone: string;
        type_locale: string;
        type_note: string;
        type_bpm: string;
        type_unicode: string;
        type_email: string;
        type_phone: string;
        type_ip: string;
        type_cidr: string;
        type_contrast: string;
        type_transform: string;
        type_fileSize: string;
        type_bandwidth: string;
        type_coordinates: string;
        vx_width: string;
        vx_height: string;
        vx_swap: string;
        vx_presets: string;
        vx_angle: string;
        vx_direction: string;
        vx_addStop: string;
        vx_removeStop: string;
        vx_stopColor: string;
        vx_x: string;
        vx_y: string;
        vx_blur: string;
        vx_spread: string;
        vx_inset: string;
        vx_outset: string;
        vx_shadowN: string;
        vx_linked: string;
        vx_separate: string;
        vx_tl: string;
        vx_tr: string;
        vx_br: string;
        vx_bl: string;
        vx_all: string;
        vx_weight: string;
        vx_sample: string;
        vx_tracks: string;
        vx_addTrack: string;
        vx_remove: string;
        vx_pattern: string;
        vx_flags: string;
        vx_testText: string;
        vx_matches: string;
        vx_noMatch: string;
        vx_invalid: string;
        vx_group: string;
        vx_second: string;
        vx_minute: string;
        vx_hour: string;
        vx_dom: string;
        vx_month: string;
        vx_dow: string;
        vx_nextRuns: string;
        vx_localTime: string;
        vx_offset: string;
        vx_play: string;
        vx_stop: string;
        vx_tap: string;
        vx_cents: string;
        vx_snap: string;
        vx_octaveUp: string;
        vx_octaveDown: string;
        vx_copy: string;
        vx_copied: string;
        vx_valid: string;
        vx_network: string;
        vx_broadcast: string;
        vx_netmask: string;
        vx_firstHost: string;
        vx_lastHost: string;
        vx_hosts: string;
        vx_ratio: string;
        vx_large: string;
        vx_normal: string;
        vx_downloadAt: string;
        vx_oneGB: string;
        vx_lat: string;
        vx_lng: string;
        vx_decimal: string;
        vx_dms: string;
        vx_openMap: string;
        vx_private: string;
        vx_loopback: string;
        vx_public: string;
        vx_linkLocal: string;
        vx_multicast: string;
        vx_e164Guess: string;
        vx_digits: string;
        vx_fontLocal: string;
        vx_fontGoogle: string;
        vx_fontMissing: string;
        vx_fontGeneric: string;
        vx_fontFallback: string;
        vx_language: string;
        vx_region: string;
        vx_commands: string;
        vx_dragPoints: string;
        vx_length: string;
    };
    en: {
        type_percent: string;
        type_aspectRatio: string;
        type_gradient: string;
        type_shadow: string;
        type_borderRadius: string;
        type_fontWeight: string;
        type_fontFamily: string;
        type_gridTemplate: string;
        type_svgPath: string;
        type_regex: string;
        type_cron: string;
        type_timezone: string;
        type_locale: string;
        type_note: string;
        type_bpm: string;
        type_unicode: string;
        type_email: string;
        type_phone: string;
        type_ip: string;
        type_cidr: string;
        type_contrast: string;
        type_transform: string;
        type_fileSize: string;
        type_bandwidth: string;
        type_coordinates: string;
        vx_width: string;
        vx_height: string;
        vx_swap: string;
        vx_presets: string;
        vx_angle: string;
        vx_direction: string;
        vx_addStop: string;
        vx_removeStop: string;
        vx_stopColor: string;
        vx_x: string;
        vx_y: string;
        vx_blur: string;
        vx_spread: string;
        vx_inset: string;
        vx_outset: string;
        vx_shadowN: string;
        vx_linked: string;
        vx_separate: string;
        vx_tl: string;
        vx_tr: string;
        vx_br: string;
        vx_bl: string;
        vx_all: string;
        vx_weight: string;
        vx_sample: string;
        vx_tracks: string;
        vx_addTrack: string;
        vx_remove: string;
        vx_pattern: string;
        vx_flags: string;
        vx_testText: string;
        vx_matches: string;
        vx_noMatch: string;
        vx_invalid: string;
        vx_group: string;
        vx_second: string;
        vx_minute: string;
        vx_hour: string;
        vx_dom: string;
        vx_month: string;
        vx_dow: string;
        vx_nextRuns: string;
        vx_localTime: string;
        vx_offset: string;
        vx_play: string;
        vx_stop: string;
        vx_tap: string;
        vx_cents: string;
        vx_snap: string;
        vx_octaveUp: string;
        vx_octaveDown: string;
        vx_copy: string;
        vx_copied: string;
        vx_valid: string;
        vx_network: string;
        vx_broadcast: string;
        vx_netmask: string;
        vx_firstHost: string;
        vx_lastHost: string;
        vx_hosts: string;
        vx_ratio: string;
        vx_large: string;
        vx_normal: string;
        vx_downloadAt: string;
        vx_oneGB: string;
        vx_lat: string;
        vx_lng: string;
        vx_decimal: string;
        vx_dms: string;
        vx_openMap: string;
        vx_private: string;
        vx_loopback: string;
        vx_public: string;
        vx_linkLocal: string;
        vx_multicast: string;
        vx_e164Guess: string;
        vx_digits: string;
        vx_fontLocal: string;
        vx_fontGoogle: string;
        vx_fontMissing: string;
        vx_fontGeneric: string;
        vx_fontFallback: string;
        vx_language: string;
        vx_region: string;
        vx_commands: string;
        vx_dragPoints: string;
        vx_length: string;
    };
};
/** Splits at a separator outside (), [] and quotes. sep ' ' splits on whitespace runs. */
export declare function splitTop(s: string, sep: string): string[];
export declare function parseGradientArgs(inner: string): GradientHead | null;
export declare function parseShadows(s: string, text: boolean): ShadowValue | null;
export declare function parseRadius(s: string): RadiusValue | null;
/** Family names of a font-family list (quotes removed). */
export declare function fontFamilies(s: string): string[];
export declare const isGenericFont: (name: string) => boolean;
/** Approximate number of tracks (repeat expanded; auto-fill counts as 4). */
export declare function countTracks(tracks: string[]): number;
/**
 * A draggable point of a path: absolute position, the indexes of its x and y numbers in the number
 * list (-1 when the command has none, as H and V), whether it is a control point, and the point it
 * pulls from (drawn as a handle line)
 */
export type PathPoint = {
    x: number;
    y: number;
    ix: number;
    iy: number;
    ctrl: boolean;
    from?: {
        x: number;
        y: number;
    };
};
/**
 * The numbers of a path (with their places in the text) and its points, in absolute coordinates.
 */
export declare function pathPoints(d: string): {
    nums: {
        v: number;
        from: number;
        to: number;
    }[];
    points: PathPoint[];
};
/**
 * The path with one point moved by (dx, dy): its own numbers change (relative or absolute alike,
 * a move is the same difference), written with as many decimals as the path already uses.
 */
export declare function movePathPoint(d: string, p: PathPoint, dx: number, dy: number): string;
/** Parses a 5- or 6-field cron expression (or @daily…). */
export declare function parseCron(s: string): {
    fields: string[];
    sets: Set<number>[];
    seconds: boolean;
} | null;
export declare function nextCronRuns(fields: string[], from: Date, n: number): Date[];
/** Human-readable cron ("Every 5 minutes", "Pazartesi–Cuma günleri, saat 09:30"). locale: 'tr' or other. */
export declare function explainCron(fields: string[], locale: string): string;
export declare function isTimeZone(z: string): boolean;
/** UTC offset in minutes of a zone at a moment. */
export declare function zoneOffset(zone: string, at: Date): number;
export declare function isLocaleTag(tag: string): boolean;
/** Nearest note to a frequency (A4 = 440 Hz). */
export declare function freqToNote(hz: number): {
    midi: number;
    name: string;
    octave: number;
    cents: number;
};
export declare const noteFreq: (midi: number) => number;
export declare function codePointInfo(cp: number): {
    char: string;
    hex: string;
    name: string;
    category: string;
    utf8: string;
};
export declare function isValidEmail(s: string): boolean;
/** Normalises a phone number towards E.164. defaultCountry: calling code without + (e.g. '90'). */
export declare function normalizePhone(s: string, defaultCountry?: string): {
    e164: string;
    guess: boolean;
    digits: number;
};
/** Returns a 32-bit unsigned number. */
export declare function parseIPv4(s: string): number | null;
export declare const ipv4ToString: (n: number) => string;
export declare function isIPv6(s: string): boolean;
/** CIDR calculator. s is like "192.168.1.10/24". */
export declare function cidrInfo(s: string): {
    network: string;
    broadcast: string;
    netmask: string;
    prefix: number;
    first: string;
    last: string;
    hosts: number;
} | null;
/** WCAG relative luminance of an sRGB colour (0..255). */
export declare function relativeLuminance(rgb: number[]): number;
/** WCAG contrast ratio, 1..21. */
export declare function contrastRatio(a: number[], b: number[]): number;
/** Byte size in both decimal and binary units. */
export declare function dataInfo(n: number, unit: string): {
    bytes: number;
    decimal: string;
    binary: string;
};
/** Bandwidth in bits/s, Mbps, MB/s and seconds for 1 GB. */
export declare function bandwidthInfo(n: number, unit: string): {
    bps: number;
    mbps: number;
    mBps: number;
    oneGB: number;
};
/** "1 h 2 min", "12.5 s". */
export declare function humanDuration(s: number, tr: boolean): string;
/** "41°0′29.5″N 28°58′42.2″E" */
export declare function toDMS(lat: number, lng: number): string;
