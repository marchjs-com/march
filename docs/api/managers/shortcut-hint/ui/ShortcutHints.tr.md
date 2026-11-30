`ShortcutHints`, klavye kısayollarını keşfedilebilir yapar. Uygulama kabuğuna bir kez yerleştir, iki şey çalışmaya başlar:
kişi bir an **Alt'a basılı tuttuğunda** sayfadaki kısayolu olan her denetimin yanında küçük bir rozet belirir (Kaydet'in
yanında "Ctrl+S"), **?** tuşuna bastığında da uygulamanın tüm kısayollarını gruplayarak listeleyen bir diyalog açılır.
Boştayken kendisi hiçbir şey çizmez.

## Ne zaman kullanılır

- İnsanların başka türlü bulamayacağı birkaç klavye kısayolu olan uygulama (`hotkeys.bind`, kısayollu `command`
  düğmeleri, `data-hotkey`): bir kez **`<ShortcutHints />`** yerleştir.
- Yalnızca liste, kendi yardım sayfanda: oraya `<ShortcutHelp />` koy.
- Tutma tuşunu, gecikmeyi ya da yardım tuşunu değiştirmek: `configureShortcutHints({ holdKey, holdMs, helpKey })`
  (durum yöneticide, `shortcutHints`'te yaşar; bu bileşen yalnızca çizer).

## Nasıl çalışır

Yönetici (`march/managers/shortcut-hint`) tuşları dinler ve durumu tutar: `visible()` ve `helpOpen()`. Bilerek tembel
yüklenen bu bileşen o sinyallere tepki verir:

- `visible()` true iken, `shortcutHints.targets()`'ın döndürdüğü her öğe için bir rozetli süs katmanı (`aria-hidden`)
  açar: `aria-keyshortcuts` ya da `data-hotkey` taşıyan, gizli ve devre dışı olmayan, görünüm alanı içindeki öğeler.
  Rozet öğenin başlangıç kenarına yerleşir (RTL'ye duyarlı) ve metni `formatKey`'den geçer; Windows'ta "Ctrl+S", Mac'te
  "⌘S" okunur. Sayfa kayınca rozetler yeniden çizilir.
- `helpOpen()` true iken `ShortcutHelp` ile bir diyalog açar ve diyalog kapanınca bayrağı temizler.

Tuşu basılı tutmak (varsayılan Alt, 450 ms sonra) rozetleri gösterir; bırakmak, başka bir tuşa basmak (akor) ya da
pencereden çıkmak gizler. Yardım tuşu varsayılan olarak `?`'tir.

## Parametreler

Yok.

## Dönüş değeri

`null`: yerinde bir şey çizmez. Etkilerini kaydeder ve onu yerleştiren bileşenle birlikte temizler.

## Örnek

```tsx
import { lazy } from "march/lazy";
import { configureShortcutHints } from "march/managers/shortcut-hint";

configureShortcutHints({ holdKey: "Alt", holdMs: 350 });
const ShortcutHints = lazy(() => import("march/managers/shortcut-hint/ui").then((m) => m.ShortcutHints));

function AppShell(props: { children?: unknown }) {
  return (
    <div>
      {props.children}
      {/* Mount once: badges on Alt-hold, shortcut list on "?" */}
      <ShortcutHints />
    </div>
  );
}
```

## Sık yapılan hatalar

- Birden fazla kez yerleştirmek: yinelenen katmanlar ve iki yardım diyaloğu olur.
- Bir öğeye bağlı olmayan kısayollar için rozet beklemek: global tuşlar yalnızca yardım listesinde görünür; bir denetime
  rozet için `data-hotkey="mod+k"` ya da `aria-keyshortcuts` ver.
- `holdKey: null` yapıp yine rozet beklemek: tutma kapanır; `shortcutHints.show()`'u kendin çağır.
