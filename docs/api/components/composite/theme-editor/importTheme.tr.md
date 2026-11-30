`importTheme(text)` birinin yapıştırdığı her şeyi bir `ThemeDraft`'a çevirir; tema değilse `null` döner. Editörün Import
kutusunun arkasındaki fonksiyondur; kendi "tema yapıştır" alanında, dosya bırakmada ya da ayar içe aktarmada da
kullanabilirsin.

## Ne zaman kullanılır

- Biçimi belirsiz metin (JSON, CSS, bağlantı ya da kod): **importTheme**.
- Bağlantı olduğunu biliyorsan: `sharedDraft`; kod ise: `decodeDraft`; zaten ayrıştırılmış nesne ise: `normalizeDraft`.

## Nasıl çalışır

Metin kırpılır, sonra şu sırayla denenir:

1. **ThemeEditor CSS'i**: `m-theme-editor <kod>` işaretini içerir (bkz. `draftCss`); tam taslak çözülür.
2. **JSON** (`{` ile başlar): `ThemeDef`'e benziyorsa (`light`, metin bir `font` ve sayı bir `radius` var) `defineTheme`
   ve `draftFromTheme`'den geçer (geçersiz tanım `null` verir); değilse `normalizeDraft` ile taslak olarak okunur.
   Bozuk JSON `null` verir.
3. **Paylaşım bağlantısı** (`?theme=`, `#theme=` ya da `&theme=` içerir): `sharedDraft`.
4. **Çıplak kod** (harf, rakam, `-`, `_`; her uzunlukta): `decodeDraft`.
5. **Diğer her CSS**, örneğin başka bir aracın `themeCss` çıktısı: ilk kural bloğunun renkleri açık modu, son bloğun
   renkleri koyu modu oluşturur; ayrıca yazı tipleri ve yarıçap. Yalnız bildiği değişkenler (`--m-bg`, `--m-surface`,
   `--m-primary` …, `cat-1…8`, `brand-*`) okunur; taslak "Imported" adı ve `imported` id'siyle gelir. Hiçbirini içermeyen
   CSS `null` verir.

## Parametreler

- `text` — yapıştırılan metin.

## Dönüş değeri

Bir `ThemeDraft` ya da `null`. Hiçbir zaman hata fırlatmaz.

## Örnek

```tsx
import { importTheme, applyDraft } from "march/components/composite/theme-editor";
import { Textarea, Button } from "march/ui";

export function Paste() {
  let $text = "";
  let $bad = false;
  const go = () => {
    const d = importTheme($text);
    $bad = !d;
    if (d) applyDraft(d);
  };
  return (
    <>
      <Textarea bind:value={$text} placeholder="Paste JSON, CSS or a share link" />
      <Button on:click={go}>Import</Button>
      {$bad && <p role="alert">Not a theme.</p>}
    </>
  );
}
```

## Sık yapılan hatalar

- Yabancı CSS'ten her ayarı beklemek: yalnız renkler, yazı tipleri ve yarıçap gelir (aralık, hareket ve stil varsayılandır).
- İçinde boşluk ya da satır sonu olan bir kod yapıştırmak: yalnız kesintisiz harf, rakam, `-` ve `_` dizisi paylaşım kodu
  sayılır; başka her şey CSS olarak denenir ve `null` verir. Kodu önce kırp ve birleştir.
