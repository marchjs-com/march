`THEMES`, `ThemeDef` nesneleri olarak tüm yerleşik temaların listesidir, varsayılan başta: `hadi`, `cream`, `night`, `neon`, `indigo`, `minimal`, `contrastTheme`, `aurora`, `noirGold`, `ember`, `voyage`, `graphite`, `paper`, `mint`, `candy` ve `studio` (IDE benzeri uygulamalar için sıkı lacivert tema; bu listededir ama `march/theme`'den adıyla dışa aktarılmaz).

## Ne zaman kullanılır

- Her tema için stil dosyası üretmesi gereken derleme araçları: `THEMES.map((t) => themeCss(t, t.id === DEFAULT_THEME))` March'ın kendi derlemesinin yaptığıdır.
- Galeri ya da özel seçici göstermek: her kayıtta `id`, `name`, `description` ve `swatches` (noktalar) vardır.
- Uygulamada kişinin çalışırken seçebileceği liste `march/ui`'nin `colorThemes()`'idir; senin kaydettiğin temaları da içerir; `<ThemePicker />` onu çizer.

## Nasıl çalışır

Düz, salt okunur bir dizidir ve `march/theme` yüklenirken oluşur; içe aktarmak her hazır temanın tanımını paketine katar. Yalnızca bir temaya ihtiyacı olan uygulamanın tarayıcı paketine bunu sokma; tek hazır temayı (örneğin `aurora`) içe aktar. Sıra, seçicilerin gösterdiği sıradır. Her kayıt `defineTheme` ile yapıldığından dondurulmuş ve geçerlidir.

## Örnek

```ts
import { THEMES, DEFAULT_THEME, themeCss } from "march/theme";
import { mkdirSync, writeFileSync } from "node:fs";

mkdirSync("public/themes", { recursive: true });
for (const t of THEMES) {
  // the default theme also answers on a bare <html>, with no data-m-theme
  writeFileSync(`public/themes/${t.id}.css`, themeCss(t, t.id === DEFAULT_THEME));
}
console.log(THEMES.map((t) => `${t.id}: ${t.name}`).join("\n"));
```

## Sık yapılan hatalar

- Tema eklemek için diziye push etmek: tipi salt okunurdur. Kendi temanı `defineTheme` ile tanımla, `march/ui`'nin `registerThemes`'i ile sun.
- Tek tema bulmak için tarayıcı kodunda `THEMES` içe aktarmak: `colorThemes()` kullan ya da tek hazır temayı içe aktar.
