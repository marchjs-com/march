`CommandPalette`, bir uygulamanın "her şeyi ara" penceresidir: Ctrl+K'ye (Mac'te ⌘K) bas, birkaç harf yaz ve menülerde
dolaşmadan bir sayfaya git ya da bir eylemi çalıştır. Bir kez kaydettiğin üç tür şeyi arar: komutlar
(`registerCommands`), sayfalar (`registerPages`, genellikle yolların ya da NavMenu öğelerin) ve `action()` nesneleri.
Yazım hatalarını bağışlar, her satırın kısayolunu gösterir ve yerel sonuçlar zayıfken sorguyu senin niyet aramana (bir
yapay zekâ ya da sunucu ucu) gönderen bir "Ask" satırı ekleyebilir.

## Ne zaman kullanılır

- Çok sayıda sayfası ve eylemi olan, kullanıcıların ne istediğini bildiği ama nerede olduğunu bilmediği uygulama:
  **CommandPalette**; görünür giriş olarak başlıkta bir `PaletteButton` ile.
- Sayfadaki tek bir listeyi (kullanıcılar, ürünler) süzen arama alanı: listenle **SearchBox**; palet bütün uygulama
  genelinde gezinme ve komutlar içindir.
- Birkaç sabit öğeli bir menü: **Menu** ya da **Dropdown**.

## Nasıl çalışır

İlk indirmende yalnızca küçük bir kabuk bulunur: kısayolu kaydeder ve açık durumu tutar. Pencere (arama, yazım
hatasına dayanıklı sıralama, satırlar) palet ilk kez açılırken yüklenen ayrı bir parçadır; `preloadPalette()` ve
`PaletteButton` onu daha erken getirir. `<CommandPalette />`'i uygulamada yüksek bir yerde bir kez çiz. Yalnızca
`openPalette()` çağırıp onu hiç çizmezsen senin yerine, prop'ların olmadan varsayılan bir palet bağlanır.

Girdi listesi reaktiftir: kayıtlı komutları, eylemleri ve sayfaları izler (girdiler kullanıcının izinlerine ya da
geçerli sayfaya göre gelip gidebilir). Bir komut `hidden` doğruysa, `can` denetimi başarısızsa ya da bir `action()`
`visible()` değilse gizlenir. Yazmak, girdileri başlık, anahtar sözcük ve gruba göre yazım hatası toleransıyla sıralar;
kutu boşken ilk `limit` girdi kayıt sırasıyla, başlıklar altında gruplanarak gösterilir (girdinin kendi `group`'u yoksa
"Actions", "Commands", "Pages").

Bir satırı seçmek paleti kapatır, sonra girdiyi çalıştırır: senin `run`'ın, ya da yalnızca `href`'i olan girdide
istemci tarafı gezinme (yönlendirici yoksa tam sayfa yükleme). Ardından `onRun(entry)` çağrılır.

**Ask satırı.** `ask` verirsen bir şey yazıldığında son satır olarak "Ask: “sorgu”" belirir. Üzerinde Enter'a basmak
`ask(query)`'yi çalıştırır. Sorgu en az 3 karakterse ve en iyi yerel eşleşme zayıfsa, `askDelay` ms (600) sonra
kendiliğinden de çalışır. `ask`, `{ results: [{ id, reason?, href?, title? }] }` döndürür: `id` kayıtlı bir komut, sayfa
ya da eyleme işaret eder ("Suggested" altında, `reason` ipucuyla gösterilir); bir bağlantıyı açmak için `href` (ve
`title`) ver. Kişi yazmaya devam ettiyse eski yanıtlar atılır; hata olursa "Ask failed — press Enter to retry"
görünür.

## Prop'lar

- `ask` — `(query) => Promise<{ results?: AskResult[] } | null | undefined>`. Senin niyet aramandır. Verilmezse Ask satırı
  yoktur.
- `askDelay` — zayıf sonuçlarda `ask`'ın kendiliğinden çalışmasından önceki ms. Varsayılan 600.
- `placeholder` — arama alanının yer tutucusu. Varsayılan "Search pages and commands…" (çevrilir). Getter kabul eder.
- `shortcut` — aç / kapa kısayolu. Varsayılan `"mod+k"`; `false` hiç kısayol kaydetmez (`openPalette()` / bir
  `PaletteButton` ile aç). Alanlara yazarken de çalışır.
- `limit` — en fazla yerel sonuç. Varsayılan 50.
- `commands` — yalnızca bu palet için ek komutlar (`registerCommands` ile aynı biçim).
- `onRun` — çalışan `PaletteEntry` (`{ id, title, group, sub?, keywords?, icon?, shortcut?, href?, run }`) ile çağrılır;
  analitik için kullan.
- `labels` — kendi metinlerin: `{ dialog, search, results, empty, hint, suggested, asking, askFailed, ask(query) }`.
  Vermediklerin çevrilmiş yerleşik metni kullanır.
- `hint` — listenin altındaki tuş ipucu satırı: `true` (varsayılan metin "↑↓ to move · Enter to open · Esc to close"),
  `false` (yok) ya da kendi içeriğin.
- `empty` — "sonuç yok" için `labels.empty` metni yerine kendi içeriğin.
- `askIcon` — Ask satırının simgesi. Varsayılan sparkles; `false` yok.
- `class` — pencereye ek sınıf (pencerede ayrıca `m-palette` vardır).

## Örnek

```tsx
import { CommandPalette, PaletteButton, registerCommands, registerPages } from "march/ui";
import { plus } from "march/icons";

// Register once, anywhere; the returned function removes them (done automatically with the owner)
registerPages([
  { id: "home", title: "Dashboard", href: "/", group: "Go to" },
  { id: "billing", title: "Billing", href: "/billing", group: "Go to", keywords: "invoice plan payment" },
]);
registerCommands([
  { id: "doc.new", title: "New document", group: "Document", icon: plus, shortcut: "mod+alt+n", run: createDocument },
]);

function App() {
  return <>
    <header><PaletteButton label="Search…" /></header>
    <Routes />
    {/* An optional AI intent search: type "where do I see my invoices" and get Billing suggested */}
    <CommandPalette
      ask={async (q) => ({ results: (await api.intent(q)).map((r) => ({ id: r.id, reason: r.why })) })}
      onRun={(entry) => track("palette", entry.id)} />
  </>;
}
```

## Erişilebilirlik ve klavye

Bir `listbox`'ı denetleyen, etiketli bir arama alanına sahip kipli `Dialog`; alan odağı tutar ve vurgulu satırı
`aria-activedescendant` ile gösterir. ↑ / ↓ gezer (başa döner), PageUp / PageDown 8 satır atlar, Enter çalıştırır,
Escape hemen kapatır (alanın kendi Escape'i yalnızca metni silerdi) ve odak eski yerine döner. Grup başlıkları
sunum amaçlıdır; kısayollar `kbd` olarak çizilir.

## Sık yapılan hatalar

- `<CommandPalette />`'i birkaç yerde çizmek: her biri kısayolu kaydeder; bir tane çiz, başka yerlerden
  `openPalette()` ile aç.
- `run` ya da `href`'i olmayan bir komut kaydetmek: görünür ama hiçbir şey yapmaz.
- Hiçbir yerde kayıtlı olmayan id döndüren bir `ask`: `href` taşımayan satırlar atılır.
- Ağır bir aramayı `ask`'a koyup her tuşta çalışmasını beklemek: yalnızca Enter ile ya da en az 3 karakterle gecikmeden
  sonra çalışır.
