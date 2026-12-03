`VolumeControl`, bir oynatıcının ses düzeyidir: hoparlörü düzeye göre 0 ile 3 dalga gösteren bir sessize alma anahtarı (dalgalar koniden büyür, sessizde bir çarpı görünür) ve yatay ya da dikey, satır içi ya da üzerine gelince ya da odaklanınca açılan bir açılır pencerede (`compact`) bir kaydırıcı. Tekerlek, denetimin herhangi bir yerinde onu değiştirir, 2'ye kadar `max` yüzde 100'ün üstüne yükseltir (yüzde 100 işaretinden sonra uyarı rengiyle) ve `advanced` mono ve denge içeren bir ayar paneli ekler.

## Ne zaman kullanılır

- Herhangi bir ses ya da video oynatıcı: denetim çubuğuna koyun.
- Oynatıcısız `bind:value` ile bir karıştırıcı kanalı ya da uygulama geneli ses.
- Döner görünüm için `Knob` kullanın.

## Nasıl çalışır

Her March form denetiminin ortak denetim prop'larını taşır. Ona bir `player` verirseniz oynatıcının sesini, sessiz durumunu ve (`advanced` ile) mono ve dengeyi sürer; yoksa bir değer denetimidir: `bind:value`, `bind:muted`, `bind:mono`, `bind:balance`. `orientation`, `"horizontal"` ya da `"vertical"`dır, `compact` kaydırıcıyı açılır pencereye taşır, `wheel` fare tekerleğini açar ve `step` tuş adımıdır. Bir `player` ile yüzde 100'ün üstündeki yükseltmeyi, mono ve dengeyi `march/av/fx` uygular (`onMono` ve `onBalance` bildirir).

## Prop'lar

Her March form denetiminin ortak denetim prop'larını (`value`, `setValue`, `onChange`, `id`, `name`, `class`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onBlur`, `onFocus`) paylaşır ve şunları ekler:

- `player`: Sürdüğü ve okuduğu oynatıcı (setVolume / setMuted); yoksa durum değer özelliklerinde.
- `muted`: Sessiz: değer ya da `bind:muted`.
- `setMuted`: Sessizi geri yazar (`bind:muted` bunu verir).
- `onMute`: Sessiz düğmesi değişince çağrılır.
- `max`: En yüksek ses (varsayılan 1); 2'ye kadar %100'ün üstüne güçlendirir, 1'in üstü uyarı renginde.
- `step`: Kaydırıcının, tuşların ve tekerleğin adımı (varsayılan 0.05).
- `orientation`: "horizontal" (varsayılan) ya da "vertical".
- `compact`: Yalnız sessiz düğmesi görünür; kaydırıcı üzerine gelince ya da odakta açılır pencerede açılır.
- `wheel`: Fare tekerleği üzerindeyken sesi değiştirir (varsayılan true).
- `advanced`: Mono ve denge içeren bir ayar düğmesi (varsayılan false).
- `mono`: Mono (iki kanal karışık): değer ya da `bind:mono`.
- `setMono`: Monoyu geri yazar (`bind:mono` bunu verir).
- `onMono`: Mono değişince çağrılır (march/av/fx uygular).
- `balance`: Denge −1 (sol) … 1 (sağ): değer ya da `bind:balance`.
- `setBalance`: Dengeyi geri yazar (`bind:balance` bunu verir).
- `onBalance`: Denge değişince çağrılır (march/av/fx uygular).
- `showValue`: Kaydırıcının yanında yüzde (varsayılan false).
- `format`: Sesin metni (gösterilen ve seslendirilen), varsayılan "75%".
- `icon`: Kendi hoparlörün: `(düzey 0–3, sessiz) => düğüm`.
- `labels`: Metinler: mute, volume, settings, mono, balance.
- `size`: "sm" ya da "md" (varsayılan).
- `inverse`: Koyu medya üzerinde (video): açık ikon ve iz.
- `color`: Dolgunun tema rengi.
- `motion`: Dalgaların ve dolgunun hareketi: açık (varsayılan) ya da `false` / "none".

## Örnek

```tsx
import { VolumeControl } from "march/player";

export const Volume = (p: { player: any }) => <VolumeControl player={p.player} compact />;

// a standalone value, with a boost up to 200%
let $v = 0.8;
export const Mixer = () => <VolumeControl bind:value={$v} max={2} orientation="vertical" />;
```

## Sık yapılan hatalar

- Düz bir `<audio>` öğesinde `max` değerini 1'in üstüne ayarlamak: tarayıcı sesini 1 ile sınırlar; yükseltme March motorunu gerektirir.
- Dar bir çubukta kaydırıcıyı satır içi koymak: açılır pencere olarak açılması için `compact` kullanın.
