`draftFromTheme(def)` bir `ThemeDef`'i (`defineTheme`'in döndürdüğü nesne) editörün düzenlediği düz veri biçimi olan
`ThemeDraft`'a çevirir. Yerleşik temalar bu yolla düzenlenebilir olur (`presetDraft`, birinin `draftFromTheme`'idir)
ve bir defineTheme JSON'u bu yolla içe aktarılır. Tersini `draftToTheme` yapar.

## Ne zaman kullanılır

- Zaten `ThemeDef` olarak var olan bir temayı düzenlemek ya da genişletmek: **draftFromTheme**.
- Yerleşik bir tema, id'siyle: **presetDraft(id)** ya da **presetCopy(id)**.
- Tek renkten tema: **draftFromColor**.

## Nasıl çalışır

Taslak tanımın `id`, `name`, `description`, renk, yazı tipi (`font`, `display`, `displayWeight`), `radius` değerlerini
ve `style`'ın taslakta karşılığı olan parçalarını (yüzey, parıltı, gölge türü, vurgu, harf aralığı, simge kalınlığı,
yoğunluk, kenarlık kalınlığı) alır. Ayrıca tanımın `tokens` değerlerini taslağın alanlarına geri okur: yazı ölçeği
(temel boyut ve oran), satır aralığı, ağırlıklar ve mono yazı tipi, köşe yarıçapı açılımı, aralık, yoğunluk, gölge gücü,
kenarlık kalınlığı, hareketin süreleri ve ivme eğrileri. `base` tanımın id'sine ayarlanır; böylece editör onu başlangıç noktaları arasında
vurgular. `alwaysDark` bir temada taslağın açık tarafı koyu renklerden doldurulur. `ThemeDef`'in söylemediği her şey
yerleşik varsayılanı alır (ayarlamadığı bir token).

Geri okunmayan: taslakta alanı olmayan token'lar. Tanımın ek özel token'ları taslak üzerinden gidiş-dönüşte kaybolur.

## Parametreler

- `def` — bir `ThemeDef`.

## Dönüş değeri

Yeni bir `ThemeDraft`.

## Örnek

```ts
import { defineTheme } from "march/theme";
import { draftFromTheme, draftToTheme } from "march/components/composite/theme-editor";

declare const mine: Parameters<typeof defineTheme>[0]; // your theme definition
const draft = draftFromTheme(defineTheme(mine));
draft.shape.radius = 4; // tighten the corners
const sharper = draftToTheme(draft);
```

## Sık yapılan hatalar

- `draftToTheme(draftFromTheme(def))`'in `def`'e eşit olmasını beklemek: taslakta alanı olmayan özel `tokens` ve taslakta yeri olmayan diğer alanlar atılır.
- Düzenlenen tema için yerleşik `id`'yi korumak: ona kendi id'sini ver (bkz. `presetCopy`).
