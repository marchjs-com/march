`themeCss(def, isDefault = false)`, bir `ThemeDef`'i onu uygulayan CSS metnine çevirir: açık ve koyu kip için, `data-m-theme="<id>"` kapsamında özel özellikler (`--m-bg`, `--m-primary`, `--m-font`, ...). March'ın yerleşik temaları stil dosyasına böyle dönüşür, senin temanın sayfaya ulaşması da böyle olur.

## Ne zaman kullanılır

- Derleme sırasında, `defineTheme` sonucundan `forest.css` yazmak için; sonra `march/ui`'nin `registerThemes([{ id, name, href }])` ve `setColorTheme(id)`'si ya da düz bir `<link>` ile yüklenir.
- Bir tema düzenleyicide canlı önizleme için: CSS'i bir `<style>` içine koy (CSP'ne dikkat) ve önizleme elementine `data-m-theme` yaz.
- Yerleşik bir temayı *kullanmak* için gerekmez.

## Nasıl çalışır

Çıktı bir yorumla (ad ve açıklama) başlar, ardından üç kural gelir:

1. Açık kip: `:root[data-m-theme="id"], [data-m-theme="id"]`; fontlar, yarıçap, ek `tokens`, stil belirteçleri ve açık renk değişkenleri. Seçici özniteliği taşıyan her elementle de eşleştiğinden tema bir kartın içinde kapsamlı çalışır (başka temanın sayfasında önizleme).
2. Sisteme göre koyu: `@media (prefers-color-scheme: dark)` içinde, `data-theme="light"` konmadıkça.
3. Seçime göre koyu: kökte ya da elementte `data-theme="dark"` varsa.

`isDefault = true` ise kurallar `data-m-theme` olmayan `:root` ile de eşleşir; böylece tema, öznitelik konmadan önce de uygulanır: `hadi` varsayılan olarak böyle çalışır. `alwaysDark` temada açık kural koyu renkleri kullanır.

Yazdığın renklerin yanında türetilmiş belirteçler üretir: yazı tonları (`--m-primary-text` ve benzerleri, yumuşak zeminlerinde 4,5:1'e göre koyulaştırılmış), `--m-on-*-fill`, durum dolguları, kategori başına `--m-cat-N-text`, marka renkleri, temanın gölgeleri ve stil belirteçleri. Temanın boş bıraktığı belirteçler `initial`'a sıfırlanır; iç içe tema dıştakinin camını ya da parıltısını miras almaz.

## Örnek

```ts
import { themeCss, aurora } from "march/theme";
import { writeFileSync } from "node:fs";

// A build script: one stylesheet per theme the app offers.
writeFileSync("public/themes/aurora.css", themeCss(aurora));

// The app's default theme also answers when no data-m-theme is set.
writeFileSync("public/themes/brand.css", themeCss(brandTheme, true));
```

## Sık yapılan hatalar

- Her çizimde tarayıcıda çağırmak: derleme zamanı metin üreticisidir; CSS'i bir kez yaz.
- Sıkı bir CSP altında sonucu `<style>` içine gömmek: bağlı stil dosyası (`style-src 'self'`) kullan; `loadTheme` böyle yapar.
- İki temada `isDefault = true`: ikisi de çıplak kökü ister; yalnızca biri olmalı.
