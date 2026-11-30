`Pager`, bir liste ya da tablonun altındaki Önceki / Sonraki sayfa denetimidir: "‹ Previous · 21–40 of 134 · Next ›".
`<Pagination variant="simple">`'ın eski adıdır; Pagination'dan önce yazılmış uygulamalar için tutulur, yani basit
görünümlü `Pagination`'dır ve birkaç ek sınıf adı taşır. Yeni kodda doğrudan **Pagination** kullan; daha fazla seçeneği
var (numaralı sayfalar, özel etiketler, `status`, `gap`).

## Ne zaman kullanılır

- Zaten `Pager` kullanan kodu sürdürmek (`.m-pager`, `.m-pager-info`, `[data-prev]` ve `[data-next]` kancaları çalışmaya
  devam eder).
- Yeni kod: **Pagination** (`variant="simple"` aynı şeyi verir, `variant="numbers"` sayfa numaralarını gösterir).
- Sonsuz kaydırma ya da "daha fazla yükle": sonraki sayfayı yükleyen bir **Button** daha basittir.

## Nasıl çalışır

`Pagination`'ı `variant: "simple"` ile çağırır, prop'larının hepsini değiştirmeden geçirir (erişimciler canlı kalır),
`<nav>`'a `m-pager` sınıfını ekler, aralık metnine `m-pager-info` ekler ve ilk ile son düğmeye `data-prev` /
`data-next` öznitelikleri koyar. İki kipi vardır:

- **Sayfa numarası kipi** (toplamı biliyorsun): `page` (1'den başlar), `total` ve `size` ver. Denetim "21–40 of 134" ve
  "Page 2 of 7" gösterir, ilk sayfada Önceki'yi, son sayfada Sonraki'yi devre dışı bırakır ve `onPage(yeniSayfa)`'yı
  çağırır. `sizes` listesi `onSize`'ı çağıran bir "Rows per page" seçimi ekler.
- **İmleç kipi** (sunucu "sonraki imleç" verir, toplam yok): `hasPrev`, `hasNext`, `onPrev`, `onNext` ver. Düğmeler bu
  boolelere göre etkinleşir ve `onPage` yerine bu işleyicileri çağırır.

## Prop'lar

- `page` — geçerli sayfa, 1'den başlar (sayfa numarası kipi). Değer, sinyal ya da erişimci; `bind:page={$page}` çalışır.
- `total` — satır sayısı; `size` ile sayfa sayısını ve aralık metnini verir.
- `size` — sayfa başına satır (Pagination'ın varsayılanı 20).
- `onPage(page)` — yeni sayfayla çağrılır.
- `sizes` — sayfa başına satır seçenekleri, örneğin `[20, 50, 100]`; seçimi gösterir. `onSize(size)` seçimle çağrılır;
  `size`'ı kendin güncellemelisin.
- `hasPrev`, `hasNext` — imleç kipi: öncesinde / sonrasında sayfa var mı?
- `onPrev`, `onNext` — imleç kipi işleyicileri.
- `class` — köke ek sınıf.

Pagination'ın diğer prop'ları da geçirilebilir (iletilir).

## Örnek

```tsx
import { Pager, Table } from "march/ui";

function OrdersTable(props: { orders: { id: number }[]; total: number }) {
  let $page = 1;
  let $size = 20;
  return <section>
    <Table rows={props.orders} columns={[{ key: "id", label: "Order" }]} />
    {/* offset mode: the page lives in a signal; the data is loaded for it elsewhere */}
    <Pager bind:page={$page} total={props.total} size={$size} sizes={[20, 50]} onSize={(n) => { $size = n; $page = 1; }} />
  </section>;
}
```

## Erişilebilirlik ve klavye

`<nav aria-label="Pagination">` içinde gerçek düğmelerdir (Tab, Enter / Space). Aralık metni nazik bir canlı bölgedir;
ekran okuyucu sayfa değişince "41–60 of 134" diye duyurur. Önceki ve Sonraki kullanılamadığında gerçekten devre dışıdır.

## Sık yapılan hatalar

- Sayfa boyutu ya da süzgeç değişince 1. sayfaya dönmemek: eski sayfa artık var olmayabilir.
- İmleç kipinde `hasNext` verip `onNext`'i atlamak: düğme etkinleşir ama bir şey yapmaz.
- `page`'i 0'dan başlatmak: sayfalar 1'den başlar.
