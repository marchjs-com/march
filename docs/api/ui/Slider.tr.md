`Slider`, bir izin üzerinde başparmağı sürükleyerek bir sayı seçtirir: ses düzeyi, saydamlık, fiyat sınırı, renk tonu.
Temayla görünümlendirilmiş yerel bir `<input type="range">`'dir ve geçerli değer yanındaki bir `<output>`'ta görünür;
kişi sürüklerken tam sayıyı görür. `format` bu sayıyı metne çevirir ("40 %", "€120", "Orta"). İzin kendisinin anlam
taşıdığı seçicilerde — bir ton şeridi, bir renk geçişi — `track` tarayıcının izini kendi izinle değiştirir ve
başparmağı üstüne çizer.

## Ne zaman kullanılır

- Kesin bir değer yazmaktan çok kabaca konumun önemli olduğu, aralığı belli bir sayı: **Slider**.
- Kesin bir sayı (tutar, adet): **NumberInput**; yan yana bir kaydırıcı ve sayı alanı da olur.
- Tek tıkla verilen birkaç adımlık puan: **Rating** ya da **Segmented**.
- İki uçlu bir aralık (en düşük ve en yüksek fiyat): iki Slider ya da özel bir aralık bileşeni.

## Nasıl çalışır

Bileşen bir kez çalışır ve girdiyi (`track` verildiyse bir ray içinde) ve `<output>`'u tutan bir `span.m-slider-wrap`
döndürür.

- **Değer.** `bind:value`, bir sinyal, `value` + `onChange` ya da denetimsiz başlangıç; varsayılan `min`'dir (`0`).
  Kişi sürüklerken her `input` olayı sayıyı yazar (`onChange(v)`); bağlı sinyal başparmağı canlı izler. Değişiklik
  bitince — işaretçi bırakılınca ya da her tuş basışında — `onChange`'den sonra bir kez `onCommit(v)` çağrılır. Pahalı
  kısmı (kaydetme, istek) orada yap.
- `min`, `max`, `step` girdinin canlı öznitelikleridir (varsayılan `0`, `100`, `1`); tarayıcı değeri onlara oturtur.
- `<output>` `format(v)`'yi ya da düz sayıyı gösterir ve `for` ile girdiye bağlıdır. `showValue={false}` onu kaldırır.
- `valueText(v)`, ekran okuyucunun çıplak sayı yerine söylediği metni, `aria-valuetext`'i ayarlar ("40 degrees").
- `track`: `true` denetimin renginde bir geçiş çizer, bir metin CSS'i izi boyayan (bir gradyan) bir sınıf adıdır, bir
  düğüm iz olarak çizilir. Girdi üstte yerel bir range olarak kalır; klavye, formlar ve ekran okuyucular her zamanki
  gibi çalışır; başparmak çizilir ve dolgusunu `--m-slider-thumb` belirler (örneğin seçilen renk).
- `disabled` ve `readonly` ikisi de girdiyi devre dışı bırakır. Bir `<Field>` içinde id, etiket, `aria-invalid` ve
  `aria-describedby` alandan gelir.

## Prop'lar

- `value` / `bind:value` — `number`, varsayılan `min`.
- `min`, `max`, `step` — sayılar, varsayılan `0`, `100`, `1`.
- `format` — gösterilen değer için `(v) => metin ya da düğüm`.
- `showValue` — `false` değeri gizler.
- `valueText` — `aria-valuetext` için `(v) => string`.
- `track` — `true`, bir sınıf adı ya da bir düğüm.
- `onChange` — her harekette `(v) => void`; `onCommit` — biten her değişiklikte bir kez `(v) => void`.
- Ortak denetim prop'ları: `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onFocus`,
  `onBlur`, `class` (sarmalayıcıya). Renk `m:color`'dan gelir.

## Olaylar

Değer hareket ederken `onChange(v)`, kişi bırakınca (ya da her tuş basışından sonra) `onCommit(v)`, girdiden
`onFocus` / `onBlur`.

## Örnek

```tsx
import { Slider, Field } from "march/ui";

function PhotoAdjust(props: { apply: (s: { brightness: number; hue: number }) => void }) {
  let $brightness = 100;
  let $hue = 200;
  const save = () => props.apply({ brightness: $brightness, hue: $hue });
  return <div>
    {/* the preview follows every movement; the request is sent once, on release */}
    <Field label="Brightness">
      <Slider bind:value={$brightness} min={0} max={200} step={5} format={(v) => `${v} %`} onCommit={save} />
    </Field>
    {/* --m-slider-thumb is inherited: set it on an ancestor to fill the thumb with the picked hue */}
    <div style={`--m-slider-thumb: hsl(${$hue} 80% 50%)`}>
      <Field label="Hue">
        <Slider bind:value={$hue} max={360} track="hue-strip" showValue={false}
          valueText={(v) => `${v} degrees`} onCommit={save} />
      </Field>
    </div>
    <img src="/photo.jpg" alt="" style={`filter: brightness(${$brightness}%) hue-rotate(${$hue}deg)`} />
  </div>;
}
// CSS: .hue-strip { background: linear-gradient(to right, red, yellow, lime, cyan, blue, magenta, red); }
```

## Erişilebilirlik ve klavye

Yerel bir range girdisi: ← ↓ ve → ↑ `step` kadar adım atar, Page Up / Page Down daha büyük adımlar atar, Home / End
`min` / `max`'a atlar. Adı Field'dan (ya da `aria-label`'dan) gelir; sayı tek başına az şey söylüyorsa (bir ton, bir
beden adı) `valueText` ver. Görünen `<output>` girdiye `for` ile bağlıdır.

## Sık yapılan hatalar

- `onChange` içinde kaydetmek: bir sürüklemede defalarca çalışır; `onCommit` içinde kaydet.
- `max - min`'i bölmeyen bir `step`: tarayıcı `max`'a ulaşamaz; uyan bir adım seç.
- Değeri gizleyip `valueText` vermemek: ekran okuyucu yalnız "200" gibi bir sayı söyler, anlamsız kalabilir.
- `readonly`'nin kaydırıcıyı odaklanabilir tutmasını beklemek: `disabled` gibi devre dışı kalır.
