`shortcutHintManager`, kısayol ipucu yöneticisinin yaşam döngüsü tutamacıdır; `shortcutHints`'in arkasındaki nesnedir.
Rozetleri göstermek ve yardım listesini açmak için `shortcutHints` kullan; yöneticinin çalıştığını kontrol etmek,
seçeneklerini okumak ya da kapatmak için bu tutamacı kullan. `shortcutHints.dispose()` ve
`shortcutHintManager.dispose()` aynı işi yapar.

## Ne zaman kullanılır

- İpuçlarını göstermek, yardımı açmak, `entries()` okumak: `shortcutHints`.
- Seçenekler: `configureShortcutHints({ holdKey, holdMs, helpKey, selector })`; bu, `shortcutHintManager.configure(...)`'tır.
- Kontrol etmek ya da durdurmak: `alive()`, `config()`, `dispose()`.

## Üyeler

- `name`: `"shortcut-hint"`; olaylarının önekidir (`shortcut-hint:show`, `shortcut-hint:hide`). Tireye dikkat:
  `managerChannelOf("shortcut-hint")`.
- `get()`: ilk çağrıda oluşturulan örnek (tuş dinleyicileri ve yardım tuşu o anda eklenir). Tepkiseldir: bağlamalar yeniden
  oluşturulan örneği izler.
- `alive()`: örnek var mı.
- `config()`:
  - `holdKey` rozetleri göstermek için basılı tutulan tuş, varsayılan `"Alt"` (`"Control"`, `"Shift"`, `"Meta"` da olur;
    `null` kapatır);
  - `holdMs` önce ne kadar basılı tutulacağı, varsayılan 450;
  - `helpKey` yardım listesini açan kısayol, varsayılan `"?"`, yoksa `null`;
  - `selector` kısayolu olan sayılan elementler, varsayılan `"[aria-keyshortcuts],[data-hotkey]"`.
- `configure(partial)`: seçenekleri birleştirir ve canlı örneği kapatır (rozetler gizlenir, yardım listesi kapanır);
  sonraki kullanım yenisini kurar.
- `dispose()`: dinleyicileri ve yardım tuşunu kaldırır, rozetleri gizler ve yardımı kapatır.

## Örnek

```ts
import { shortcutHintManager, configureShortcutHints, shortcutHints } from "march/managers";

// Hold Control (instead of Alt) for a quarter of a second; no "?" shortcut.
configureShortcutHints({ holdKey: "Control", holdMs: 250, helpKey: null });

shortcutHints.show();
console.log(shortcutHintManager.alive());           // true
console.log(shortcutHintManager.config().holdKey);  // "Control"

shortcutHintManager.dispose();                      // hides everything
```

## Sık yapılan hatalar

- Yardım penceresi açıkken seçenek değiştirmek: yeniden yapılandırma onu kapatır.
- Olayları dinlerken tiresiz `"shortcutHint"` adını kullanmak: yöneticinin adı `"shortcut-hint"`'tir.
