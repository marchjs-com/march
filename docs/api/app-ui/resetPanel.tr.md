`resetPanel(layout, def, defs)`, **tek bir paneli varsayılan yerine** (`place`'in anlattığı yere) geri gönderir ve diğer
her şeyi kullanıcının düzenlediği gibi bırakır. Panel menüsündeki "Reset panel" girdisidir.

## Ne zaman kullanılır

Kullanıcı bir paneli tuhaf bir yerde kaybettiğinde (başka gruba sürüklenmiş, katlanmış) ve geri istediğinde. Tüm düzeni
sıfırlamak için bunun yerine bir hazır düzen (`presetLayout`) kullan.

## Parametreler

- `layout`: `DockTree`. Değiştirilmez.
- `def`: sıfırlanacak panelin `PanelDef`'i.
- `defs`: tüm panel tanımları (`def`'in yanına yerleşebileceği paneller bunların arasında olmalı); çünkü `addMissing` paneli
  bunlardan yeniden yerleştirir.

## Dönüş değeri

Yeni bir `DockTree`. Panel grubundan çıkarılır, büyütme biter ve `addMissing` onu `def.place`'in söylediği yere koyar
(başka panelin yanında sekme, yanında bölme ya da sağ kenar). Panel düzendeki tek panelse aynı `layout` döner;
bilinmeyen panel olduğu gibi eklenir. Boşalan gruplar kaybolur. `def`, `defs` içinde olmalıdır; değilse panel geri konmaz.

## Örnek

```ts
import { resetPanel, type PanelDef } from "march/app-ui";

const defs: PanelDef[] = [
  { id: "editor" },
  { id: "console", place: { near: "editor", zone: "bottom", size: 0.3 } },
];

// The user dragged the console far away; send it home.
layout = resetPanel(layout, defs[1]!, defs);
```

## Sık yapılan hatalar

- `defs` içinde olmayan bir `def` vermek: panel düzenden kaybolur.
- Panelin eski boyutunun ya da katlanmış durumunun kalmasını beklemek: boyutları ve bayrakları `place`'ten alır.
