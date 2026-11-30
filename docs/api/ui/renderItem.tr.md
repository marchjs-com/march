`renderItem(item, args, close)`, tek bir menü girdisini çizer. `Menu`, `ContextMenu` ve `menuPanel` ile yapılan her
panelde bir `MenuItem` listesinin her öğesini DOM'a çeviren budur; böylece hepsi aynı görünür ve aynı davranır:

- ayraç (`"-"` ya da `{ separator: true }`), `role="separator"`'lı bir `Divider` olur;
- bir `action()` önce düz bir girdiye çevrilir: etiketi, ikonu, `danger`'ı ve `key`'i (kısayol olarak gösterilir),
  `disabled(...args)` durumu ve `action.run(...args)`'ı çağırıp reddi yutan bir seçim işleyicisi (eylem hata
  bildirimini zaten göstermiştir);
- düz girdi bir `ListRow` olur (küçük, metni alt satıra geçebilen): başta `icon`, etiket, isteğe bağlı `sub` satırı,
  sonda bir `CheckMark` (`checked` verildiyse) ve `Kbd` ile çizilen `shortcut`. `danger` kırmızı görünümü, `current`
  renkli "buradasın" görünümünü ekler.

Satırın ne olduğu girdiye bağlıdır. `href` ile `role="menuitem"`'lı bir yönlendirici bağlantısıdır; tıklama olağan
şekilde izlenir ve hemen ardından `close(false)` çalışır (hemen kapatmak, yönlendiricinin belge düzeyindeki tıklama
işleyicisi görmeden bağlantıyı sayfadan kaldırırdı). Aksi halde `role="menuitem"`'lı bir `<button>`'dır (`checked`
girdide `aria-checked` ile `menuitemcheckbox` / `menuitemradio`); `disabled` doğruyken devre dışıdır; tıklama önce
`close(true)`'yu, sonra `onSelect(...args)`'ı çağırır. Bütün satırlar `tabindex="-1"` taşır: odak aralarında Tab ile
değil, ok tuşlarıyla gezer.

Bileşen yazarları için dışa açılmış iç bir yapı taşıdır. Uygulama kodunda girdileri `Menu`'nün `items`'ında tanımla.

## Parametreler

- `it` — çizilecek `MenuItem`.
- `args` — `onSelect`'e ve bir eylemin `run` / `disabled`'ına verilen argümanlar.
- `close` — `(refocus: boolean) => void`; girdi seçilince çağrılır (düğmelerde `true`, bağlantılarda `false`).

## Dönüş değeri

Bir DOM düğümü: `Divider` ya da `ListRow` elementi.

## Örnek

Kendi `role="menu"` kapsayıcının içinde durağan bir girdi listesi:

```tsx
import { For } from "march";
import { renderItem, type MenuItem } from "march/ui";

function InlineMenu(props: { items: MenuItem[]; onClose: () => void }) {
  return <div role="menu" aria-label="Quick actions" class="m-menu">
    <For each={props.items}>{(it) => renderItem(it(), [], () => props.onClose())}</For>
  </div>;
}
```

## Sık yapılan hatalar

- Gizli girdileri süzmesini beklemek: ne verilirse onu çizer. Önce `itemVisible` ile süz.
- Değişen bir liste için çağırıp düğümleri saklamak: her çağrı yeni bir satır kurar; satırlar listeyi izlesin diye
  reaktif bir fonksiyon ya da `For` içinde çiz.
