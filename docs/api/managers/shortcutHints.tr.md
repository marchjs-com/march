`shortcutHints`, klavye kısayollarını keşfedilebilir kılar. Kullanıcı bir tuşu (varsayılan Alt) bir an basılı tutunca
kısayolu olan her elementin üstünde küçük bir rozet belirir. `?` tuşu, uygulamanın tarif ettiği tüm kısayolların yardım
listesini açar. Bu dışa aktarım durum ve tuş yönetimidir; çizimi bir kez bağladığın `<ShortcutHints />` bileşeni yapar.

## Ne zaman kullanılır

- Çok kısayollu uygulamalar (düzenleyiciler, yönetim araçları, e-posta): insanlar belgeleri okumadan bulabilsin.
- Menüdeki "Klavye kısayolları" düğmesi: `shortcutHints.openHelp()`.
- Kendi yardım penceren: `shortcutHints.entries()` ve `helpOpen()` oku.

## Nasıl çalışır

`shortcutHints`, yöntemleri yöneticinin tek örneğine (ilk kullanımda oluşturulur) giden düz bir nesnedir:

- `visible()`, `show()`, `hide()`: rozetlerin gösterilip gösterilmediği. `holdKey` tuşunu `holdMs` süre (Alt, 450 ms)
  basılı tutmak `show()`'u çağırır; bırakmak, onunla başka bir tuşa basmak (Alt+S gibi bir kombinasyon kullanıcının kısayolu
  bildiğini gösterir) ya da pencereden ayrılmak `hide()`'ı çağırır. Olaylar: `shortcut-hint:show`, `shortcut-hint:hide`.
- `targets(root?)`: şu anda kısayolu olan sayılan elementler: `selector` ile eşleşenler (varsayılan
  `[aria-keyshortcuts],[data-hotkey]`); devre dışı olanlar ve `hidden`, `inert` ya da `aria-hidden="true"` içindekiler
  atlanır. Komut düğmeleri (`command:id`) `aria-keyshortcuts`'u kendileri koyduğundan bulunurlar.
- `entries()`: iki kaynaktan, kısayol yöneticisinin bağlamalarından ve `ui/keys` kısayollarından, yinelenenler çıkarılmış
  tepkisel `{ combo, label, description, group, active }` listesi. Yalnızca açıklaması olan kısayollar görünür.
- `openHelp()`, `closeHelp()`, `helpOpen()`: yardım listesi. `helpKey` (varsayılan `?`) kısayol yöneticisiyle bağlanır ve
  listeyi açar.
- `dispose()`: tuş dinleyicilerini ve yardım tuşunu kaldırır, her şeyi gizler.

Seçenekler (`configureShortcutHints`): `holdKey` (`null` basılı tutarak göstermeyi kapatır), `holdMs`, `helpKey` (yoksa
`null`), `selector`.

## Örnek

```tsx
import { shortcutHints, configureShortcutHints } from "march/managers";
import { ShortcutHints } from "march/managers/shortcut-hint/ui";

configureShortcutHints({ holdKey: "Alt", holdMs: 300 });

export function App() {
  return (
    <>
      <button aria-keyshortcuts="Control+S">Save</button>
      <button on:click={() => shortcutHints.openHelp()}>Keyboard shortcuts</button>
      {/* draws the badges and the help dialog; mount it once */}
      <ShortcutHints />
    </>
  );
}
```

## Sık yapılan hatalar

- `<ShortcutHints />` olmadan rozet beklemek: yönetici yalnızca durumu tutar.
- `aria-keyshortcuts` ya da `data-hotkey` olmadan kısayol eklemek: rozetler elementleri bu özniteliğe göre bulur.
- Açıklamasız kısayol tanımlayıp yardım listesinin neden onları göstermediğini merak etmek.
