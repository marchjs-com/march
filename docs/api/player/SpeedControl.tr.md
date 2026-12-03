`SpeedControl`, oynatma hızını 0,25x ile 4x arasında ayarlar: bir bölümlü seçicide hazır hızlar, eksi ve artıyla ve bir kaydırıcıyla (0,05) ince adımlar, bir "perdeyi koru" anahtarı ve "akıllı hız" (sessizlikleri atla; yayılır, uygulamayı motor yapar). Satır içi ya da hızı gösteren ("1,25x") ve aynı paneli bir açılır pencerede açan kompakt bir düğmenin arkasında. `<` ve `>` tuşları hazır hızlar arasında gezer.

## Ne zaman kullanılır

- Dinleyicilerin 1,25x ya da 1,5x istediği podcast, ders ya da sesli kitap oynatıcıları.
- Dil öğrenme (daha yavaş konuşma) ya da videoyu gözden geçirme (daha hızlı).
- Bir oynatıcının denetim çubuğunda bir düğme: `compact` kullanın.

## Nasıl çalışır

Her March form denetiminin ortak denetim prop'larını taşır. Ona bir `player` verirseniz oynatıcıyı sürer; yoksa `bind:value` kullanın. `presets` hızlı hızları listeler, `min`, `max` ve `step` aralığı belirler, `fine` ince adımları gösterir, `pitchToggle` ve `smartToggle` iki anahtarı gösterir; durumları `preservePitch` ve `smartSpeed` içindedir (her birinin bir ayarlayıcısı ve geri çağrısı vardır). `keys`, `<` ve `>` kısayollarını açar ya da kapatır, `labels` her metni değiştirir.

## Prop'lar

Her March form denetiminin ortak denetim prop'larını (`value`, `setValue`, `onChange`, `id`, `name`, `class`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onBlur`, `onFocus`) paylaşır ve şunları ekler:

- `player`: Sürdüğü (setRate, setPreservePitch) ve okuduğu oynatıcı.
- `presets`: Hazır seçenek olarak sunulan hızlar (varsayılan 0.5, 0.75, 1, 1.25, 1.5, 2).
- `min`: En yavaş hız (varsayılan 0.25).
- `max`: En hızlı hız (varsayılan 4).
- `step`: −/+ ve kaydırıcının ince adımı (varsayılan 0.05).
- `compact`: Hızı gösteren bir düğme ("1.25×") denetimleri açılır pencerede açar.
- `fine`: İnce ayar sırası (−, kaydırıcı, +): `false` gizler.
- `pitchToggle`: "Perdeyi koru" anahtarı: `false` gizler.
- `smartToggle`: "Akıllı hız" anahtarı: `false` gizler.
- `preservePitch`: Hız değişirken perdeyi koru: değer ya da `bind:preservePitch` (oynatıcı varsa onunki).
- `setPreservePitch`: preservePitch'i geri yazar (`bind:preservePitch` bunu verir).
- `onPreservePitch`: "Perdeyi koru" değişince çağrılır.
- `smartSpeed`: Sessizlikleri atla: değer ya da `bind:smartSpeed`; motor uygular.
- `setSmartSpeed`: smartSpeed'i geri yazar (`bind:smartSpeed` bunu verir).
- `onSmartSpeed`: "Akıllı hız" değişince çağrılır.
- `format`: Bir hızın metni (varsayılan "1.25×").
- `keys`: Odak içerideyken < ve > tuşları hazır hızlarda gezinir (varsayılan true).
- `labels`: Metinler.
- `size`: "sm" ya da "md" (varsayılan).
- `inverse`: Koyu medya üzerinde: açık renkli küçük düğme.
- `color`: Tema rengi.
- `motion`: Hareket (hız değişince sayı zıplar, açılır pencere girer): açık ya da `false` / "none".

## Örnek

```tsx
import { SpeedControl } from "march/player";

// a button that shows "1.25x" and opens the panel
export const Speed = (p: { player: any }) => <SpeedControl player={p.player} compact />;

// inline, with your own presets
let $rate = 1;
export const Inline = () => <SpeedControl bind:value={$rate} presets={[0.75, 1, 1.25, 1.5, 2]} />;
```

## Sık yapılan hatalar

- Motor desteği olmadan "akıllı hız"ın sessizlikleri atlamasını beklemek: denetim yalnız seçimi yayar (`onSmartSpeed`); uygulamayı oynatıcınız yapmalıdır.
- Medya motorunun desteklediğinden büyük bir `max` ayarlamak: tarayıcılar hızı genelde 4x ile sınırlar.
