`configureShortcutHints`, kısayol rozetlerini hangi tuşun göstereceğini ve kısayol yardım listesini hangi tuşun
açacağını ayarlar. Yönetici (`shortcutHints`) kısayolları keşfedilebilir kılar: bir tuşu (varsayılan Alt) basılı tutmak
kısayolu olan her öğenin üzerinde küçük bir rozet gösterir, `?` tuşu tanımladığınız tüm kısayolların listesini açar.
Yönetici yalnız durumu ve tuşları tutar; rozetleri ve diyaloğu `march/managers/shortcut-hint/ui` içindeki
`<ShortcutHints />` bileşeni çizer.

## Ne zaman kullanılır

- Alt uygulamanızla çakışıyorsa (tuval aracı, tarayıcı menü tuşu): `holdKey: "Shift"` seçin ya da basılı tutmayı kapatın.
- `?` kullanıcılarınızın girdi dışında sık yazdığı bir karakterse ya da yardım için başka tuş istiyorsanız.
- Kısayol taşıyıcısı olarak başka öğeler kullanıyorsanız (`aria-keyshortcuts` ya da `data-hotkey` değil): `selector`.

## Nasıl çalışır

`configureShortcutHints(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır (tuş dinleyicileri kalkar,
rozetler gizlenir); `shortcutHints`'in sonraki kullanımı yenisini başlatır. Bir öğe `selector` ile eşleşirse kısayolu
var sayılır; rozet metni üzerinden okunur. Yardım listesi (`entries()`), kısayol yöneticisindeki tanımlı bağlamaları
ve arayüz yardımcılarının kaydettiği kısayolları gruplayarak birleştirir.

## Parametreler

- `config.holdKey` — `"Alt"` (varsayılan), `"Control"`, `"Shift"` ya da `"Meta"`; `null` basılı tutma hareketini kapatır
  (yine de `show()` çağırabilirsiniz).
- `config.holdMs` — rozetler görünmeden önce tuşun basılı tutulacağı süre. Varsayılan `450`.
- `config.helpKey` — yardım listesini açan tuş. Varsayılan `"?"`; `null` hiç yok (`openHelp()` kendiniz çağrılır).
- `config.selector` — kısayolu olan öğelerin CSS seçicisi. Varsayılan `"[aria-keyshortcuts],[data-hotkey]"`.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { configureShortcutHints, shortcutHints, hotkeys } from "march/managers";
import { ShortcutHints } from "march/managers/shortcut-hint/ui";

configureShortcutHints({ holdKey: "Shift", holdMs: 600, helpKey: "F1" });

hotkeys.bind("mod+k", openSearch, { description: "Search", group: "General" });

// Mount once, near the root of the app
<ShortcutHints />;
```

## Sık yapılan hatalar

- `<ShortcutHints />` bileşenini yerleştirmeyi unutmak: yönetici çalışır ama hiçbir şey çizilmez.
- Kısayolları `description` olmadan bağlamak: çalışırlar ama yardım listesinde görünmezler.
