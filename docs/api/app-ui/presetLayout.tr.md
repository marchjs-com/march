`presetLayout(preset, defs)`, **adlandırılmış bir hazır düzenden** bir düzen kurar ve eldeki panellere uydurur.
`fromTree(preset.tree())` ve ardından `restoreLayout`'tur; yani hazır düzenin adını verdiği ama uygulamada olmayan paneller
düşer, hazır düzenin unuttuğu paneller `place` yerlerine eklenir.

## Ne zaman kullanılır

Düzene bir hazır düzenle başlamak ya da çalışırken hazır düzen değiştirmek için (`DockLayout`, "Layout: ..." menüsü ve
komutları ile `DockApi.preset` için bunu yapar).

## Parametreler

- `preset`: bir `Preset` (`{ title, tree }`; `tree`, `row`/`col`/`tabs` döndüren bir fonksiyondur) ya da `undefined`.
- `defs`: `PanelDef[]`, şimdi var olan paneller.

## Dönüş değeri

Yeni bir `DockTree`; `preset` `undefined` ise (kayıttan bilinmeyen ad aranmış) ya da kullanılabilir bir şey kalmazsa
`null`. `preset.tree()` her çağrıda çalışır; hazır düzen her seferinde taze veri kurabilir.

## Örnek

```ts
import { presetLayout, row, col, tabs, type Preset, type PanelDef } from "march/app-ui";

const presets: Record<string, Preset> = {
  focus: { title: "Focus", tree: () => tabs(["editor", "console"]) },
  wide: { title: "Wide", tree: () => row([0.2, tabs("files")], [0.8, col([0.7, tabs("editor")], [0.3, tabs("console")])]) },
};
const defs: PanelDef[] = [{ id: "files" }, { id: "editor" }, { id: "console" }];

const layout = presetLayout(presets["wide"], defs); // null if the name is wrong
```

## Sık yapılan hatalar

- Olmayabilecek bir ad için `null`'ı işlememek.
- `tree`'yi fonksiyon yerine değer olarak yazmak.
