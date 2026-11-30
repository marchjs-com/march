`ActionButton`, bir `action()` nesnesini düğme olarak çizer. Eylem (`march/ui`'dan `action`), bir kullanıcı komutunu
tek nesnede tanımlar: etiketi, işi yapan fonksiyonu ve çevresindeki kuralları (yetki kontrolü, "Emin misin?" onayı,
gerekçe sorusu, başarı ve hata bildirimleri, geri alma). `ActionButton` bunların hepsini eylemden okur; komutun
göründüğü her yerde aynı şeyi yeniden yazmazsın. Aynı `remove` eylemi tablo satırında düğme, `Menu` içinde girdi ve
komut paletinde komut olarak birebir aynı davranır.

## Ne zaman kullanılır

- Komutu `action(label, fn, options)` ile tanımladıysan: **ActionButton**. Gizleme, meşgul durumu, onay ve
  bildirimler hazır gelir.
- Tablonun satır ya da toplu eylemi düz bir nesneyse (`{ label, run, visible?, disabled?, busy?, opts? }`): yine
  **ActionButton**; bu biçimi de kabul eder.
- Koruması ve bildirimi olmayan tek seferlik bir tıklama: `on:click` ile düz bir **Button** daha sadedir.
- Tek tetikleyicinin arkasında birden çok eylem: `items={[edit, remove]}` ile bir **Menu** (o da eylem alır).

## Nasıl çalışır

`ActionButton` sabit bir element değil, reaktif bir fonksiyon döndürür. Okuduğu bir şey (eylemin görünürlüğü,
`args`) değiştikçe ne çizeceğine yeniden karar verir:

- `action` üzerinde `run` fonksiyonu yoksa (ör. `action={null}`): hiçbir şey çizilmez.
- `action.visible(...args)` false dönerse (kullanıcının sahip olmadığı bir `can` ya da öyle diyen bir `hidden`
  seçeneği): hiçbir şey çizilmez. Düğme, kullanıcının basamayacağı bir şeyi göstermek yerine kaybolur.
- Aksi halde bir `Button` çizer: `loading` değeri `action.busy()`'yi, `disabled` değeri `action.disabled(...args)`'ı
  izler. Bir `action()` çalışırken hem meşgul (dönen gösterge, `aria-busy`) hem devre dışıdır; ikinci tıklama işi
  ikinci kez başlatamaz.

Tıklamada önce senin `onClick`'in çağrılır (düğmenin içinde durduğu menüyü kapatmak için kullanışlı), sonra verdiysen
`props.run`, vermediysen `action.run(...args)`. Onay, gerekçe sorusu, meşgul durumu ve bildirimleri `action.run`
yapar. Sonuçlanınca `onDone(sonuç)` çağrılır; kullanıcı onayı iptal ettiyse sonuç `undefined` olur. Hata fırlarsa
eylem hata bildirimini zaten göstermiştir; `onError(hata)` çağrılır ve hata daha yukarı taşınmaz.

Alt öğe vermezsen etiket eylemin etiketidir. Eylemin bir klavye kısayolu varsa (`opts.key`, ör. `"mod+backspace"`)
düğmenin `title`'ı onu gösterir ("Delete (Ctrl+Backspace)"); düğme kısayolu yalnızca gösterir, tuşu bağlamaz.
ActionButton'ın kullanmadığı her öznitelik (`role`, `title`, `data-*`, `aria-*`, `on:click`) alttaki Button'a geçer.

## Prop'lar

- `action` — zorunlu. Bir `action()` nesnesi ya da düz `{ label, run, visible?, disabled?, busy?, opts? }`; burada
  `label` metin ya da fonksiyondur, `opts` içinde `danger`, `icon` ve `key` olabilir.
- `args` — `run`, `visible` ve `disabled`'a verilen argümanlar: bir dizi (`[row]`) ya da dizi döndüren bir fonksiyon
  (`() => [$selected]`). Varsayılan: argüman yok.
- `run` — `action.run` yerine aynı argümanlarla çalışan fonksiyon (ör. tablonun, sonra seçimi temizleyen toplu
  çalıştırması). Kendi içinde `action.run`'ı çağırmazsa eylemin onayını ve bildirimlerini atlar.
- `variant` — Button görünümü. Varsayılan: eylem `danger` işaretliyse `"danger"`, değilse `"secondary"`.
- `size` — `"sm"`, `"md"` (varsayılan) ya da `"lg"`.
- `icon` — baştaki ikon. Varsayılan: eylemin kendi `opts.icon`'u.
- `iconOnly` — `true` yalnızca ikonu çizer; etiket `aria-label` olur, düğme adını korur.
- `spinner`, `shape`, `block`, `class` — Button'a geçer, anlamları oradakiyle aynı.
- `onDone(sonuç)` — eylem çalıştıktan sonra çağrılır (iptal edildiyse `undefined` ile).
- `onError(hata)` — eylem hata fırlattığında çağrılır.
- `children` — eylemin etiketinin yerine geçen etiket.

## Olaylar

Her düğmedeki gibi `onClick` / `on:click` ver. `onClick` eylemden önce çalışır; eylemin nasıl bittiğini `onDone` ve
`onError` bildirir.

## Örnek

```tsx
import { ActionButton, action } from "march/ui";
import { trash, archive } from "march/icons";

type Doc = { id: string; title: string };

// defined once, used in rows, menus and the palette
const remove = action("Delete", (doc: Doc) => api.delete(doc.id), {
  danger: true, icon: trash, key: "mod+backspace",
  confirm: (doc) => `Delete "${doc.title}"?`,
  success: "Deleted",
  can: "docs.delete", // hidden for users without this permission
});

function DocRow(props: { doc: Doc; onArchive: (doc: Doc) => void }) {
  return <li class="row">
    <span>{props.doc.title}</span>
    {/* danger look comes from the action; spinner while api.delete runs */}
    <ActionButton action={remove} args={[props.doc]} size="sm" iconOnly />
    {/* a plain action object works too */}
    <ActionButton action={{ label: "Archive", run: props.onArchive, opts: { icon: archive } }}
      args={() => [props.doc]} variant="ghost" size="sm" onDone={() => console.log("archived")} />
  </li>;
}
```

## Erişilebilirlik ve klavye

Button üzerinden yerel bir `<button>`'dır: odaklanır, Enter ve Space ile çalışır, eylem sürerken `aria-busy` taşır.
`iconOnly` ile eylemin etiketi erişilebilir ad olur. Kullanıcının kullanamayacağı düğme devre dışı bırakılmaz,
kaldırılır; ekran okuyucu hiç çalışmayacak bir denetimi duyurmaz.

## Sık yapılan hatalar

- Düz kodda `h(ActionButton, { args: [row()] })` yazmak: orada dizi bir kez okunur. Düğme güncel satırı izlesin diye
  `args: () => [row()]` ver (March JSX'te `args={[$row]}` zaten canlı bir getter'dır).
- `onClick` içinde ayrıca `remove.run(row)` çağırmak: eylem iki kez çalışır. Düğme onu zaten çalıştırır.
- `title`'ın kısayolu bağladığını sanmak: `opts.key` yalnızca gösterilir; tuşu bir komut ya da kısayol ile kaydet.
- `run` verip onay penceresi beklemek: `run`, korumalarıyla birlikte `action.run`'ın yerine geçer.
