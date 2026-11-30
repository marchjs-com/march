`draftCss(draft)` bir temanın stil dosyasını döndürür: `themeCss(draftToTheme(draft))`'in ürettiği CSS; taslağın
kendisi ilk satırdaki bir yorumda kodlanmış olarak yer alır (`/* m-theme-editor <kod> */`). Dosyayı uygulamana
yükle (ya da `<link>` ile bağla), tema çalışır; editörün Import alanına geri yapıştırırsan yalnız renkler değil taslağın
tamamı geri gelir.

## Ne zaman kullanılır

- Yayınlanacak ya da indirilecek bir stil dosyası (Export sekmesinin "CSS"i, `<id>.css` olarak kaydedilir): **draftCss**.
- Yorumsuz, yalnız CSS: `march/theme`'den `themeCss(draftToTheme(d))`.
- CSS yerine kaynak kod: **draftCode**.

## Nasıl çalışır

Yorum, `encodeDraft` çıktısıdır; `importTheme` onu `m-theme-editor` işaretinden bulur ve `decodeDraft` ile çözer.
Yorum olmasaydı bir CSS dosyası yalnız renkleri, yazı tiplerini ve yarıçapı geri verirdi (bkz. `importTheme`), çünkü
CSS, editörün aralık birimi ya da gölge gücü gibi diğer ayarlarını geri kazanılabilir biçimde tutamaz. CSS kapsamı `[data-m-theme="<id>"]`: bir açık blok, ardından `prefers-color-scheme` ve
`data-theme="dark"` altında koyu mod.

## Parametreler

- `draft` — bir `ThemeDraft`.

## Dönüş değeri

CSS metni.

## Örnek

```ts
import { writeFileSync } from "node:fs";
import { draftCss, importTheme, draftFromColor } from "march/components/composite/theme-editor";

const draft = draftFromColor("#0e7490", "Ocean");
const css = draftCss(draft);
writeFileSync("public/themes/ocean.css", css);
console.log(importTheme(css)?.name); // "Ocean": the comment restores everything
```

## Sık yapılan hatalar

- Dosyayı küçültürken ilk yorumu silmek: stil dosyası yine çalışır ama artık tam olarak içe aktarılamaz.
- Temayı `href` olmadan `registerThemes` ile kaydetmek: seçici yüklemek için `href: "themes/ocean.css"` ister.
