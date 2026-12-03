// AudioManager: every media player of the app in one place. One sound at a time (starting one pauses the others),
// ducking (a voice message lowers the music while it plays), what happens when the tab is hidden, and the user's
// volume / mute / speed remembered across visits.
//
//   import { audio, configureAudio } from "march/managers/audio";
//   configureAudio({ exclusive: true, background: "pause" });
//   const voice = mediaPlayer(url, { manager: { duck: { level: 0.2 } } });   // mediaPlayer registers itself
//   audio().playing()   audio().setVolume(0.5)   audio().pauseAll()
//
// Events: audio:register, audio:play, audio:pause, audio:duck ({ on }), audio:background ({ visible }).
import { signal, computed, effect, untrack, type Accessor } from "../../core/reactive.ts";
import { defineManager, emit } from "../manager.ts";
import { persisted } from "../storage/index.ts";
import { viewport } from "../viewport/index.ts";
import type { MediaPlayer } from "../../av/types.ts";

/** What a hidden tab does to a player. @tr Sekme gizlenince oynatıcıya ne olur. */
export type BackgroundMode = "play" | "pause" | "mute";

/** Ducking: how low the others go and how fast. @tr Kısma: diğerleri ne kadar ve ne hızla kısılır. */
export interface DuckOptions {
  /** Volume scale of the others while this one plays (default 0.2). @tr Bu çalarken diğerlerinin ses ölçeği. */
  level?: number | undefined;
  /** Ramp in ms (default 300). @tr Geçiş süresi (ms). */
  fade?: number | undefined;
}

/** Options of register() (also mediaPlayer's `manager` option). @tr register() seçenekleri. */
export interface AudioRegisterOptions {
  /** Plays along with others: never paused by `exclusive`, never pauses them. @tr Diğerleriyle birlikte çalar. */
  mix?: boolean | undefined;
  /** Lower the others while this one plays (implies `mix`). @tr Bu çalarken diğerlerini kıs. */
  duck?: boolean | DuckOptions | undefined;
  /** Hidden-tab behaviour for this player (default: the config's). @tr Bu oynatıcı için gizli sekme davranışı. */
  background?: BackgroundMode | undefined;
  /** Remembered preferences this player starts with (mediaPlayer passes the ones not given in its options). @tr Oynatıcının başladığı hatırlanan tercihler. */
  adopt?: readonly ("volume" | "muted" | "rate")[] | undefined;
}

/** AudioManager options. @tr Ses yöneticisi seçenekleri. */
export interface AudioConfig {
  /** One sound at a time: starting a player pauses the others (default true). @tr Aynı anda tek ses (varsayılan açık). */
  exclusive: boolean;
  /** Hidden tab: keep playing, pause (resumed on return) or mute (default "play"). @tr Gizli sekme: çal, duraklat ya da sustur. */
  background: BackgroundMode;
  /** Keep volume, mute and speed in storage (default true). @tr Ses, sessiz ve hızı sakla (varsayılan açık). */
  remember: boolean;
  /** Storage key of the preferences (default "audio"). @tr Tercihlerin saklama anahtarı. */
  key: string;
  /** Is the page visible (default: the ViewportManager's `visible`; tests pass a signal). @tr Sayfa görünür mü. */
  visible: (() => boolean) | null;
}

/** The remembered preferences. @tr Hatırlanan tercihler. */
export interface AudioPrefs { volume: number; muted: boolean; rate: number }

/** A player the manager can lower: mediaPlayer() handles have `attenuate`. @tr Yöneticinin kısabildiği oynatıcı. */
export type ManagedPlayer = MediaPlayer & { attenuate?(key: string, scale: number, fade?: number): void };

/** The AudioManager instance. @tr Ses yöneticisi örneği. */
export interface AudioHub {
  /** Registered players (reactive). @tr Kayıtlı oynatıcılar. */
  players: Accessor<ManagedPlayer[]>;
  /** Players playing now (reactive). @tr Şu an çalanlar. */
  playing: Accessor<ManagedPlayer[]>;
  /** The player started last (reactive). @tr En son başlayan oynatıcı. */
  current: Accessor<ManagedPlayer | null>;
  /** Remembered volume 0–1+ (reactive). @tr Hatırlanan ses düzeyi. */
  volume: Accessor<number>;
  muted: Accessor<boolean>;
  rate: Accessor<number>;
  /** Add a player (mediaPlayer does it unless `manager: false`). Returns unregister. @tr Oynatıcı ekle; kaydı silen işlevi döndürür. */
  register(player: ManagedPlayer, opts?: AudioRegisterOptions): () => void;
  /** Lower the others while `player` plays, restore when it stops. Returns off. @tr `player` çalarken diğerlerini kıs. */
  duck(player: ManagedPlayer, opts?: DuckOptions): () => void;
  /** Set every player's volume and remember it. @tr Tüm oynatıcıların sesini ayarla ve hatırla. */
  setVolume(v: number): void;
  setMuted(m: boolean): void;
  setRate(r: number): void;
  /** Pause every player (but `except`). @tr Tüm oynatıcıları duraklat. */
  pauseAll(except?: ManagedPlayer): void;
  dispose(): void;
}

type Duck = { level: number; fade: number };
const duckOf = (o: boolean | DuckOptions | undefined): Duck | null =>
  o ? { level: (o === true ? undefined : o.level) ?? 0.2, fade: (o === true ? undefined : o.fade) ?? 300 } : null;

interface Reg { p: ManagedPlayer; mix: boolean; duck: Duck | null; background: BackgroundMode | null; offs: (() => void)[]; held: boolean }

function create(cfg: AudioConfig): AudioHub {
  const fallback: AudioPrefs = { volume: 1, muted: false, rate: 1 };
  const prefs = cfg.remember ? persisted<AudioPrefs>(cfg.key, fallback) : signal<AudioPrefs>(fallback);
  const regs = signal<Reg[]>([], { name: "audio.players" });
  const live = signal<ManagedPlayer[]>([], { name: "audio.playing" });
  const current = signal<ManagedPlayer | null>(null);
  const players = computed(() => regs().map((r) => r.p));
  const find = (p: ManagedPlayer): Reg | undefined => untrack(regs).find((r) => r.p === p);
  const id = (p: ManagedPlayer): string | null => untrack(p.item)?.id ?? untrack(p.item)?.src ?? null;
  let quiet = false; // our own setVolume calls are not "the user changed it"
  const remember = (patch: Partial<AudioPrefs>): void => {
    const cur = untrack(prefs);
    if (Object.entries(patch).some(([k, v]) => cur[k as keyof AudioPrefs] !== v)) prefs.set({ ...cur, ...patch });
  };

  const ducking = (): boolean => untrack(live).some((p) => !!find(p)?.duck);
  let lastFade = 300;
  const applyDuck = (): void => {
    const d = untrack(live).map((p) => find(p)?.duck).find(Boolean) ?? null;
    if (d) lastFade = d.fade;
    for (const r of untrack(regs)) if (!r.duck) r.p.attenuate?.("duck", d ? d.level : 1, lastFade);
    emit("audio", "duck", { on: !!d });
  };

  const onPlay = (r: Reg): void => {
    live.update((l) => (l.includes(r.p) ? l : [...l, r.p]));
    current.set(r.p);
    if (cfg.exclusive && !r.mix && !r.duck) for (const o of untrack(regs)) if (o !== r && !o.mix && !o.duck && untrack(o.p.playing)) o.p.pause();
    if (r.duck || ducking()) applyDuck();
    emit("audio", "play", { id: id(r.p) });
  };
  const onStop = (r: Reg, type: string): void => {
    const was = untrack(live).includes(r.p);
    live.update((l) => l.filter((x) => x !== r.p));
    if (was && r.duck) applyDuck();
    emit("audio", type, { id: id(r.p) });
  };

  const register = (p: ManagedPlayer, o: AudioRegisterOptions = {}): (() => void) => {
    const existing = find(p);
    if (existing) return () => unregister(existing);
    const duck = duckOf(o.duck);
    const r: Reg = { p, mix: !!o.mix, duck, background: o.background ?? null, offs: [], held: false };
    const pr = untrack(prefs);
    quiet = true;
    try {
      if (o.adopt?.includes("volume")) p.setVolume(pr.volume);
      if (o.adopt?.includes("muted")) p.setMuted(pr.muted);
      if (o.adopt?.includes("rate")) p.setRate(pr.rate);
    } finally { quiet = false; }
    r.offs.push(
      p.on("play", () => onPlay(r)),
      p.on("pause", () => onStop(r, "pause")),
      p.on("ended", () => onStop(r, "pause")),
      p.on("volumechange", () => { if (!quiet && cfg.remember) remember({ volume: untrack(p.volume), muted: untrack(p.muted) }); }),
      p.on("ratechange", () => { if (!quiet && cfg.remember) remember({ rate: untrack(p.rate) }); }),
    );
    regs.update((l) => [...l, r]);
    if (ducking()) p.attenuate?.("duck", (untrack(live).map((x) => find(x)?.duck).find(Boolean) as Duck).level, 0);
    if (untrack(p.playing)) onPlay(r);
    emit("audio", "register", { id: id(p), count: untrack(regs).length });
    return () => unregister(r);
  };
  const unregister = (r: Reg): void => {
    if (!untrack(regs).includes(r)) return;
    for (const off of r.offs) off();
    regs.update((l) => l.filter((x) => x !== r));
    const wasDucking = !!r.duck && untrack(live).includes(r.p);
    live.update((l) => l.filter((x) => x !== r.p));
    if (untrack(current) === r.p) current.set(null);
    if (wasDucking) applyDuck();
  };

  // hidden tab: pause (resumed on return) or mute the players whose mode asks for it
  const visible = cfg.visible ?? (() => viewport().visible());
  let first = true;
  const stopVisible = effect(() => {
    const v = visible();
    if (first) { first = false; if (v) return; }
    untrack(() => {
      for (const r of regs()) {
        const mode = r.background ?? cfg.background;
        if (mode === "pause") {
          if (!v && r.p.playing()) { r.held = true; r.p.pause(); }
          else if (v && r.held) { r.held = false; void r.p.play(); }
        } else if (mode === "mute") r.p.attenuate?.("background", v ? 1 : 0, 200);
      }
      emit("audio", "background", { visible: v });
    });
  });

  const each = (fn: (p: ManagedPlayer) => void): void => {
    quiet = true;
    try { for (const r of untrack(regs)) fn(r.p); } finally { quiet = false; }
  };
  return {
    players, playing: live, current,
    volume: computed(() => prefs().volume), muted: computed(() => prefs().muted), rate: computed(() => prefs().rate),
    register,
    duck(p, o = {}) {
      const r = find(p);
      if (!r) return register(p, { duck: o });
      const prev = r.duck;
      r.duck = duckOf(o);
      if (untrack(live).includes(p)) applyDuck();
      return () => { r.duck = prev; if (untrack(live).includes(p)) applyDuck(); };
    },
    setVolume(v) { each((p) => p.setVolume(v)); remember({ volume: v }); },
    setMuted(m) { each((p) => p.setMuted(m)); remember({ muted: m }); },
    setRate(r) { each((p) => p.setRate(r)); remember({ rate: r }); },
    pauseAll(except) { for (const r of untrack(regs)) if (r.p !== except && untrack(r.p.playing)) r.p.pause(); },
    dispose() {
      stopVisible();
      for (const r of [...untrack(regs)]) unregister(r);
    },
  };
}

const manager = defineManager<AudioHub, AudioConfig>("audio", create, { exclusive: true, background: "play", remember: true, key: "audio", visible: null });

/** The AudioManager (created on first call). @tr Ses yöneticisi (ilk çağrıda kurulur). */
export const audio = (): AudioHub => manager.get();
/** Set the AudioManager's options (merged into the current config); registered players must register again. @tr Ses yöneticisinin seçeneklerini ayarla. */
export const configureAudio = (config: Partial<AudioConfig>): void => manager.configure(config);
/** Stop the AudioManager and forget its players; the next call starts it again. @tr Ses yöneticisini durdur. */
export const disposeAudio = (): void => manager.dispose();
/** The AudioManager (get, configure, dispose). @tr Ses yöneticisi (get, configure, dispose). */
export const audioManager = manager;
