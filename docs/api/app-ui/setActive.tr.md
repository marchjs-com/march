`setActive(layout, panel)`, bir panelin sekmesini grubunun **öndeki sekmesi** yapar. Başka hiçbir şeyi değiştirmez:
grup açılmaz, diğer gruplara dokunulmaz, büyütülmüş durum kalır.

## Ne zaman kullanılır

Kendi kodunda görünen sekmeyi değiştirmek için; örneğin "dosyaya git" komutu zaten açık bir panel seçtiğinde. Panel
katlanmış bir grupta ya da büyütülmüş başka bir grubun arkasında olabiliyorsa `reveal` kullan: şeridi de açar ve diğer
büyütmeyi bitirir. Sekme tıklamasında bunu `DockLayout` kendisi yapar.

## Parametreler

- `layout`: `DockTree`. Değiştirilmez.
- `panel`: panel id'si.

## Dönüş değeri

Yeni bir `DockTree` (panel zaten etkin olsa da kopya). Panel düzende yoksa yine kopya alırsın ve içinde hiçbir şey değişmez.

## Örnek

```ts
import { setActive, groupOf } from "march/app-ui";

const next = setActive(layout, "problems");
groupOf(next, "problems")?.active; // "problems"
```

## Sık yapılan hatalar

- Panelin görünür olmasını beklemek: katlanmış ya da örtülü grup öyle kalır. `reveal` kullan.
- "Değişmedi"yi `===` ile sınamak: bu fonksiyon her zaman kopya döndürür.
