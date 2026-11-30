`Pagination`, sayfalara bölünmüş bir listede ilerlemeyi sağlar: arama sonuçları, bir sipariş tablosu, "Daha eski" ve
"Daha yeni" düğmeli bir akış. İki görünümü vardır. Varsayılanı, Previous / Next oklarıyla numaralı sayfa düğmeleri
çizer; ilk sayfayı, son sayfayı ve geçerli sayfanın çevresini tutar, kalanını "…" ile katlar. `variant="simple"` yalnız
Previous / Next çizer; isteğe bağlı metinler ("21–40 of 134", "Page 2 of 7") ve sayfa başına satır seçicisi ekler.
Sayfa sayısı bilinmediğinde de, örneğin imleç tabanlı API'lerde, çalışır. Sayfalar 1'den sayılır.

## Ne zaman kullanılır

- Kullanıcının sayfa sayfa gezdiği, numarayla sayfaya atlamanın işe yaradığı sonuçlar: **Pagination**.
- Sayfalaması hazır gelen bir tablo: **Table** (`urlKey` ile) ya da `crud()` kendi sayfalayıcısını çizer.
- Sonraki sayfanın imleçle (`after=…`) geldiği bir akış: `variant="simple"` ve `hasPrev` / `hasNext` ile
  **Pagination**, ya da sonsuz bir liste.
- Birkaç slayt ya da tanıtım ekranı: **PageDots**.

## Nasıl çalışır

Pagination bir kez çalışır ve bir `<nav>` çizer. Sayfayı hiç saklamaz: `page`'i okur, bir düğmeye basılınca
`onPage(p)` ve `setPage(p)`'yi (`bind:page` bunu kullanır) çağırır. Sayfayı bir sinyalde tutarsın; genellikle
`query()` anahtarının okuduğu aynı sinyalde, böylece değişince veri yeniden yüklenir.

- **Sayfa sayısı.** Verildiyse `pages`; yoksa `total` verildiğinde `Math.ceil(total / size)` (`size` varsayılanı
  20); her durumda en az 1. İkisi de yoksa sayı bilinmez: o zaman yalnız simple görünüm anlamlıdır.
- **Hangi numaralar görünür.** 1. sayfa, son sayfa ve geçerli sayfanın iki yanında `siblings` kadar sayfa (varsayılan
  1). Uçlara yakınken satır aynı uzunlukta kalsın diye birkaç sayfa daha gösterilir; her boşluk tek bir "…" olur.
- **Previous / Next** ilk / son sayfada devre dışıdır. İmleç kipinde bunu `hasPrev` / `hasNext` belirler ve
  `onPage` yerine `onPrev` / `onNext` çağrılır.
- **Simple görünüm.** `total` biliniyorsa "21–40 of 134" aralık metni görünür (nazik bir canlı bölge; ekran okuyucu
  değişikliği duyar); `total` 0 ise "No results". Düğmeler arasındaki "Page 2 of 7" durumu sayfa sayısı biliniyorsa
  görünür. `sizes`, `onSize(n)` çağıran bir sayfa başına satır `Select`'i ekler.
- Her değer (`page`, `pages`, `total`, `size`, `hasPrev`, `hasNext`) erişimci ya da sinyal olabilir ve canlı kalır.

## Prop'lar

- `page` — geçerli sayfa, 1'den başlar. Varsayılan `1`. İki yönlü bağ için `bind:page={$page}`.
- `pages` — sayfa sayısı; ya da `total` (+ `size`) ver.
- `onPage` / `setPage` — `(p) => void`, seçilen sayfayla çağrılır.
- `total` — satır sayısı; sayfa sayısını ve aralık metnini verir.
- `size` — sayfa başına satır. Varsayılan `20`.
- `siblings` — geçerli sayfanın her iki yanında gösterilen sayfa sayısı. Varsayılan `1`.
- `variant` — `"numbers"` (varsayılan) ya da `"simple"`.
- `sizes`, `onSize` — simple: sayfa başına satır seçicisinin seçenekleri ve geri çağırması.
- `hasPrev`, `hasNext`, `onPrev`, `onNext` — imleç kipi (simple görünüm, sayfa sayısı yok).
- `info` — simple: aralık metni; `false` gizler, `({ from, to, total }) => content` fonksiyonu yerine geçer.
- `status` — simple: "Page 2 of 7" metni; `false` gizler, `(page, pages) => content` yerine geçer.
- `controls` — `false` Previous / Next düğmelerini kaldırır.
- `prev`, `next` — bu düğmelerin içeriği: ikon ya da kısa metin (varsayılan: oklar; simple'da "Previous" / "Next"
  metni de).
- `gap` — atlanan sayfaların işareti: noktalar (varsayılan), kendi ikonun ya da metnin, ya da hiçbiri için `false`.
- `label` — `<nav>`'ın erişilebilir adı. Varsayılan "Pagination".
- `labels` — `{ previous?, next?, page?(n), sizes? }`: düğmelerin, bir sayfa düğmesinin ve seçicinin adları.
- `class` — `<nav>`'a eklenen sınıf.

## Örnek

```tsx
import { Pagination } from "march/ui";
import { query } from "march/data";

function Orders() {
  let $page = 1;
  let $size = 20;
  // the key reads $page and $size: changing them loads that page
  const orders = query(({ signal }) => api.orders({ page: $page, size: $size }, { signal }), { key: () => ["orders", $page, $size] });
  return <section>
    <OrderList rows={orders()?.rows ?? []} />
    <Pagination bind:page={$page} total={orders()?.total ?? 0} size={$size} />
    {/* the compact form under a mobile list, with a rows-per-page select */}
    <Pagination variant="simple" bind:page={$page} total={orders()?.total ?? 0} size={$size}
      sizes={[20, 50, 100]} onSize={(n) => { $size = n; $page = 1; }} />
  </section>;
}
```

İmleç kipi: `<Pagination variant="simple" hasPrev={!!$before} hasNext={!!$after} onPrev={older} onNext={newer} />`.

## Erişilebilirlik ve klavye

"Pagination" (ya da `label`) adlı bir `<nav>` bölgesidir. Her sayfa Tab sırasında yerel bir düğmedir, Enter ya da
Space ile çalışır; geçerli olan `aria-current="page"` taşır. Sayfa düğmesinin adı varsayılan olarak numarasıdır; daha
dolu bir ad için `labels.page` ver (`(n) => "Sayfa " + n`). Previous / Next'in erişilebilir adı vardır ve uçlarda devre
dışıdır; "…" yardımcı teknolojilerden gizlenir. Simple görünümde varsayılan düğmeler görünür metin taşır, kendi
içeriğin erişilebilir adı alır, aralık metni nazik bir canlı bölgedir.

## Sık yapılan hatalar

- `page`'i 0'dan başlıyor sanmak: ilk sayfa `1`'dir.
- Süzgeç ya da `size` değişince sayfayı başa almamak: eski sonucun 7. sayfası artık olmayabilir.
- Boş liste için `pages={0}` vermek: sayı 1'in altına inmez, bir sayfa görünür; satır yokken sayfalayıcıyı istersen
  gizle.
- İmleç kipinde numaralı görünümü kullanmak: sayfa sayısı olmadan tek bir sayfa gösterir; `variant="simple"` kullan.
