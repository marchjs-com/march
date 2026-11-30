`draftCode(draft)` bir taslak için `defineTheme` modülünün kaynağını yazar: projene yapıştırıp sürüm kontrolünde
tutabileceğin bir dosya. Editörün Export sekmesinde "defineTheme" altında gösterilen, kopyalanıp `<id>.ts` olarak
indirilebilen metin budur.

## Ne zaman kullanılır

- Temayı geliştiricilere kod olarak vermek: **draftCode**.
- Doğrudan yüklenecek bir stil dosyası: **draftCss**. Saklanacak ya da değişilecek düz veri: **draftJson**.
- Aynı tanımı çalışma zamanında nesne olarak almak: **draftToTheme**.

## Nasıl çalışır

Metin üç parçadır. Önce import'lar (`march/theme`'den `defineTheme`, `themeCss`; `march/ui`'dan `registerThemes`).
Sonra `export const <ad> = defineTheme({ … })`: taslağın `ThemeDef`'i (`draftToTheme`, üretilen `swatches` alanı
olmadan), anahtarları geçerli tanımlayıcıysa tırnaksız JSON olarak basılır; sabitin adı id'nin camelCase halidir
(`my-night` → `myNight`). Son olarak `themeCss` ile `themes/<id>.css` yazan yorum satırı bir derleme adımı ve temayı
`ThemePicker` / `ThemeMenu`'de sunan `registerThemes([{ id, name }])` satırı gelir. `tokens` içinde yalnız yerleşik
değerlerden farklı olanlar bulunur; modül kısa kalır.

## Parametreler

- `draft` — bir `ThemeDraft`.

## Dönüş değeri

Modül kaynağı; LF satır sonlu bir metin.

## Örnek

```ts
import { writeFileSync } from "node:fs";
import { draftCode, presetCopy } from "march/components/composite/theme-editor";

// generate src/themes/my-night.ts from a copy of the built-in Night Blue
const draft = presetCopy("night");
writeFileSync(`src/themes/${draft.id}.ts`, draftCode(draft));
```

## Sık yapılan hatalar

- Üretilen dosyayı olduğu gibi çalıştırıp seçici girdisinin stil dosyası yükleyeceğini sanmak: yalnız `id` ve `name`
  kaydeder; CSS'i yazdıktan sonra `href: "themes/<id>.css"` ekle (yorum satırındaki adım).
- `name`'i sonradan değiştirip yeniden üretmemek: dosya adı ve sabit adı o anki taslaktan gelir.
