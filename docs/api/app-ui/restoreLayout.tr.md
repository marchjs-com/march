`restoreLayout(raw, defs)`, **kaydedilmiş bir düzeni okur** (`serialize`'ın JSON'u) ve uygulamanın şimdiki paneline uydurur.
Her girdide güvenlidir: bozuk, eski ya da yabancı veri `null` verir, hiç istisna fırlatmaz. `DockLayout`, `storage`
içindeki değerle bunu yapar.

## Ne zaman kullanılır

Bir düzeni depodan, dosyadan ya da kullanıcı aktarımından yüklerken. Panel bilinmeyebilecekse `fromTree` sonrasında da.
`null` dönerse hazır düzene ya da `singleLayout`'a dön.

## Parametreler

- `raw`: yüklediğin her şey (`unknown`).
- `defs`: `PanelDef[]`, şimdi var olan paneller (`id`, isteğe bağlı `min` ve `place`).

## Dönüş değeri

Yeni, normalize edilmiş bir `DockTree` ya da `null`. `raw` nesne değilse, `v`'si `LAYOUT_V` değilse ya da kullanılabilir
bir şey kalmazsa `null` döner. Okurken: `defs`'te olmayan paneller atılır, iki kez geçen panel bir kez tutulur, boş kalan
gruplar kaybolur, eksik ya da geçersiz ağırlık eşit paya dönüşür, `px` yalnızca pozitifse tutulur, 12 seviyeden derin kısım
kesilir ve düğüm id'leri **yeniden verilir** (kayıtlı id'ler korunmaz). `defs`'te olup kayıtta bulunmayan paneller
`addMissing` ile `place` yerlerine eklenir.

## Örnek

```ts
import { restoreLayout, singleLayout, type PanelDef } from "march/app-ui";

const defs: PanelDef[] = [
  { id: "files" },
  { id: "editor" },
  { id: "console", place: { near: "editor", zone: "bottom", size: 0.3 } },
];

const raw = JSON.parse(localStorage.getItem("layout") ?? "null");
const layout = restoreLayout(raw, defs) ?? singleLayout(defs, "editor");
```

## Sık yapılan hatalar

- `null` yedeğini atlamak.
- Önceki düzenden id'leri tutmak: geri yükledikten sonra düğümleri yeniden ara.
- `defs`'e güncel panellerin hepsini vermemek: eksik olanlar atılır.
