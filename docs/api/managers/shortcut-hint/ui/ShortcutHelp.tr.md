`ShortcutHelp`, uygulamanın klavye kısayollarının başlıklar altında gruplanmış listesidir; her satırda açıklama ve tuşlar
tuş kapağı olarak görünür. `ShortcutHints`'in `?` diyaloğunun gösterdiği şeydir; bir yardım sayfasına, ayar ekranına ya da
yan panele kendin de koyabilirsin.

## Ne zaman kullanılır

- Kendi sayfanda bir "Klavye kısayolları" bölümü: **`<ShortcutHelp />`**.
- `?` ile açılan otomatik diyalog: onun yerine `<ShortcutHints />` yerleştir; içinde bu bileşeni kullanır.
- Tamamen özel bir yerleşim: `shortcutHints.entries()`'i (reaktif) kendin oku ve istediğin gibi çiz.

## Nasıl çalışır

Bileşen bir işlev döndürür, bu yüzden `shortcutHints.entries()` değişince yeniden çizilir. Girdiler iki kayıt defterinden
gelir: açıklaması olan `hotkeys.bind(...)` bağlamaları ve `march/ui`'daki `key()` ile tanımlanan kısayollar. Aynı
kombinasyon ve açıklamaya sahip girdiler bir kez gösterilir.

- Satırlar `group`'a göre gruplanır (bağlama sırasında verilen etiket); grubu olmayanlar "Other" altına girer. Grup
  sırası ilk görünüş sırasıdır.
- Satırın bir yanında açıklama, öbür yanında her tuş akoru için bir `Kbd` bulunur ("g i" gibi bir kombinasyon iki
  akordur, her biri platforma göre biçimlenmiş ayrı bir tuş kapağıdır).
- Şu an etkin olmayan bir girdi (başka kapsam ya da modal diyalog tarafından engellenmiş) `data-inactive` ve "Not
  available here" ipucuyla soluk gösterilir; böylece liste eksiksiz kalır ama neyin çalıştığı konusunda yalan söylemez.
- Açıklamalı kısayol yoksa "No shortcuts yet." gösterilir.

Metinler `t()`'den geçer; Türkçe katalog kayıtlıdır.

## Parametreler

Yok.

## Dönüş değeri

Reaktif bir blok: grup başına bir `<section class="m-shortcut-group">` içeren `<div class="m-shortcut-help">` (boşken
`<p class="m-muted">`).

## Örnek

```tsx
import { lazy } from "march/lazy";
import { hotkeys } from "march/managers/hotkey";

hotkeys.bind("mod+s", () => save(), { description: "Save", group: "File" });
hotkeys.bind("mod+k", () => openPalette(), { description: "Command palette", group: "General" });

const ShortcutHelp = lazy(() => import("march/managers/shortcut-hint/ui").then((m) => m.ShortcutHelp));

function HelpPage() {
  return (
    <article>
      <h1>Help</h1>
      <h2>Keyboard shortcuts</h2>
      <ShortcutHelp />
    </article>
  );
}
```

## Sık yapılan hatalar

- `description` vermeden hotkey bağlamak: listelenmez. Her kısayola açıklama ve grup ver.
- Diyalog açmasını beklemek: yalnızca listedir; diyaloğu `ShortcutHints` (ya da `shortcutHints.openHelp()`) açar.
