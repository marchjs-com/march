`announcer`, `announce`'ın arkasındaki nesnedir: duyurucunun tüm API'si tek yerde. `announce(text)` yetmediğinde
kullanırsınız: canlı bölgeleri boşaltmak, son iletileri okumak (geliştirici paneli, demo veya test için), bölge
öğelerine ulaşmak ya da kapatmak için. Metotları, ilk kullanımda oluşturulan tek ortak örneğe iletilir.

## Ne zaman kullanılır

- Ekran okuyuculara bir şey söylemek: `announce` (`announcer.announce` ile aynı).
- Sayfa tümüyle değiştiğinde bekleyenleri temizlemek: `announcer.clear()`.
- "Neler duyuruldu" bilgisini hata ayıklama panelinde göstermek ya da testte doğrulamak: `announcer.history()`,
  `announcer.regions()`.

## Üyeler

- `announce(text, opts?)`: bkz. `announce`.
- `clear()`: iki bölgeyi de boşaltır ve son iletiyi unutur; böylece sonra duyurulan aynı metin yinelenen sayılmaz.
- `history()`: son iletiler, yeniden eskiye, `{ text, politeness, at }` biçiminde. **Reaktiftir**: ona bağlı bir liste
  ileti geldikçe güncellenir. Boyut `historySize` (varsayılan 20).
- `regions()`: `{ polite, assertive }`, iki canlı bölge öğesi (gerekirse oluşturur). Testler ve geliştirici araçları için.
- `dispose()`: zamanlayıcıları iptal eder, bölgeleri katman yığınından kaldırır ve geçmişi boşaltır. Sonraki `announce`
  her şeyi yeniden kurar.

## Örnek

```tsx
import { announcer, announce } from "march/managers";

announce("Sepet güncellendi");

export function AnnouncementLog() {
  return (
    <ul>
      {/* history() is reactive and newest first */}
      <For each={() => announcer.history()}>
        {(item) => <li>{item().politeness}: {item().text}</li>}
      </For>
    </ul>
  );
}

// In a test
announcer.clear();
announce("Saved");
await new Promise((r) => setTimeout(r, 80));          // the text lands ~50 ms later
expect(announcer.regions().polite?.textContent).toBe("Saved");
```

## Sık yapılan hatalar

- `announce`'tan hemen sonra `regions().polite.textContent` okumak: metin kısa bir zamanlayıcıdan sonra yazılır.
- İletiler arasında "sıfırlamak" için `announcer.dispose()` çağırmak. `clear()` kullanın; `dispose` bölgeleri tümüyle
  kaldırır.
