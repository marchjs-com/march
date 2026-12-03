`JogWheel`, DJ tarzı bir tarama tekerleğidir. Üzerinde sürükleyerek tarayın (bir tur `secondsPerTurn` saniyedir), fırlatın; hareket motorunda yavaşlayarak durana dek yuvarlanır. Etrafını çentik işaretleri sarar; `spin` ile oynatmayla birlikte bir plak gibi döner.

## Ne zaman kullanılır

- Çubuğun fazla kaba kaldığı ses, podcast ya da şarkı sözü zamanlama işlerinde ince tarama.
- Video düzenleme araçları için dokunsal bir denetim.
- Düz bir zaman çizelgesi için `Seekbar` kullanın.

## Nasıl çalışır

Ona bir `player` verirseniz o oynatıcıyı arar; tutarken oynatıcı duraklar, bırakınca yeniden çalar (`pauseWhileScrub`). `player` yoksa saniye cinsinden bir değer denetimidir: `bind:value`, `onChange` ve isteğe bağlı bir `duration` sınırı. Her March form denetiminin ortak denetim prop'larını taşır. Tekerlek sürüklemeye, klavyeye (oklar bir çentik, Page tuşları bir tam tur) ve fare tekerleğine yanıt verir; rolü zaman üzerinde bir kaydırıcıdır. Azaltılmış harekette çalarken yine döner ama ivme kapalıdır.

## Prop'lar

Her March form denetiminin ortak denetim prop'larını (`value`, `setValue`, `onChange`, `id`, `name`, `class`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onBlur`, `onFocus`) paylaşır ve şunları ekler:

- `player`: Sardığı ve okuduğu oynatıcı (zaman, süre, çalıyor).
- `duration`: Saniye cinsinden uzunluk (varsayılan oynatıcınınki; ikisi de yoksa sonu yok).
- `secondsPerTurn`: Tam bir turun sardığı saniye (varsayılan 8).
- `detents`: Tur başına çentik; ok tuşu bir çentik oynatır (varsayılan 24, 0 çentikleri gizler).
- `spin`: Kayıt gibi çalarken dön (varsayılan true; azaltılmış harekette durur).
- `momentum`: Fırlatınca dönmeye devam et (varsayılan true).
- `coast`: Bir fırlatmanın en çok kaç ms süreceği (varsayılan 900).
- `pauseWhileScrub`: Teker tutulurken oynatıcıyı duraklat, sonra yeniden çal (varsayılan true).
- `size`: "sm" (120 px), "md" (160 px, varsayılan), "lg" (220 px) ya da px.
- `color`: İşaretin ve halkanın tema rengi.
- `label`: Tekerin altındaki görünür ad (erişilebilir adı da).
- `center`: Orta: `(saniye) => düğüm`, bir düğüm ya da `false`; varsayılan zaman.
- `format`: Bir zamanın metni (varsayılan "1:23").
- `valueText`: Seslendirilen değer (varsayılan "1:23 of 4:05").
- `grooves`: Tablanın olukları (varsayılan true).
- `motion`: Hareket: dönme ve süzülme açık ya da `false` / "none".
- `roleDescription`: Seslendirilen rol adı (varsayılan "jog wheel").
- `onScrubStart`: Bir sarma başlayınca (basış) çağrılır.
- `onScrubEnd`: Bir sarma bitince (süzülmeden sonra) çağrılır.

## Örnek

```tsx
import { JogWheel } from "march/player";

// seeks a player: one turn is 4 seconds
export const Scrub = (p: { player: any }) => <JogWheel player={p.player} secondsPerTurn={4} label="Scrub" />;

// a plain value in seconds
let $t = 0;
export const Value = () => <JogWheel bind:value={$t} duration={240} spin={false} />;
```

## Sık yapılan hatalar

- Uzun bir dosyada kaba atlamalar için kullanmak: bir tur yalnız birkaç saniyedir; büyük hareketler için bir `Seekbar` ekleyin.
- Hem `player` hem `bind:value` vermek: `player` varsa değer oynatıcıdır.
