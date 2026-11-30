`fontStack(font)`, bir yazı tipi için CSS `font-family` değerini verir: tarayıcının metni o yazı tipiyle çizmesi için
`font-family:` sonrasına koyduğun dize. Web yazı tipi için tırnaklı adı ve genel bir yedeği (`"Inter", sans-serif`),
sistem yazı tipi için ailenin hazır yığınını (`Georgia, "Times New Roman", serif`) döndürür.

## Ne zaman kullanılır

- Bir aile seçtin (FontPicker, `googleFonts()` ya da `SYSTEM_FONTS`'tan) ve uygulamak için CSS gerekiyor: bir style
  özniteliği, bir CSS değişkeni, bir tema ayarı.
- Kendi `FontFamily` nesneni yazdın ve March'ın kullandığı güvenli tırnaklamayı istiyorsun.
- FontPicker ile genellikle gerekmez: `onPick` geri çağrısı zaten bu işlevin sonucu olan `choice.stack`'i verir.

## Nasıl çalışır

İşlev saftır. Yazı tipinin bir `stack` dizesi varsa (yerleşik her sistem yazı tipinde vardır) o dize aynen döner. Yoksa
`"<aile>", <genel>` kurar: aile adı çift tırnak içine alınır, önce içindeki `"` ve `\` karakterleri silinir (garip bir
ad tırnaktan kaçamasın), genel aile ise kategoriden gelir: `sans-serif` ve `display` için `sans-serif`, `serif` için
`serif`, `handwriting` için `cursive`, `monospace` için `monospace`. Yedek sayesinde web yazı tipi yüklenirken ya da
yüklenemezse metin yine doğru türde ve okunur kalır.

Yalnızca metin üretir. Yazı tipini yüklemez: bir web yazı tipi, stil sayfası sayfaya eklendikten sonra kendi
yüzüyle çizilir (bkz. `loadFont()`).

## Parametreler

- `font` - `family` ve `category`, isteğe bağlı olarak `stack` içeren nesne. Tam bir `FontFamily` uyar,
  `{ family: "Inter", category: "sans-serif" }` de uyar.

## Dönüş değeri

`font-family` CSS özelliği için bir dize.

## Örnek

```tsx
import { fontStack, loadFont } from "march/ui";

export function Headline() {
  let $ready = false;
  const font = { family: "Playfair Display", category: "serif" } as const;
  loadFont(font.family, { weights: [700] }).then((ok) => ($ready = ok));

  return (
    // "Playfair Display", serif - and plain serif until the font has arrived
    <h1 style={{ fontFamily: $ready ? fontStack(font) : "serif", fontWeight: 700 }}>Hello</h1>
  );
}
```

## Sık yapılan hatalar

- CSS'te çıplak aile adını kullanmak: boşluklu adlar tırnak ister ve yedeği kaybedersin. `fontStack()` kullan.
- Bir yazı tipini kullanılabilir yapmasını beklemek: hiçbir şey yüklemez.
