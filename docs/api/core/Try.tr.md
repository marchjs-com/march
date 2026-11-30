`Try`, March'ın **hata ve yükleme sınırıdır**. İçindeki bir şey oluşturulurken ya da çalışırken hata fırlatırsa veya içindeki
bir `async` bileşen başarısız olursa `Try` bunu yakalar ve sayfayı bozmak yerine bir yedek içerik gösterir. İçindeki bir
`async` bileşen verisini beklerken kullanıcının ne göreceğine de o karar verir. Kendi başına başarısız olabilecek bir
parçanın (widget, rota, sunucudan yüklenen liste) çevresine koy; tek bir hata her şeyi çökertmesin.

## Ne zaman kullanılır

- `async` bileşenlerde veri çeken ya da hesaplayan her şeyin çevresinde: `<Try loading={<Skeleton />}><Report /></Try>`.
- Tam kontrol etmediğin bir parçanın (eklenti içeriği, kullanıcının yazdığı şablonlar, grafik) çevresinde; çökme yerel kalsın.
- Son savunma hattı olarak tüm sayfa ya da uygulama kabuğunun çevresinde, dostça bir hata ekranı ve yeniden dene düğmesiyle.
- `query()` verisi: kendi `loading()` / `error()` durumu vardır; yalnızca o isteğin durumu lazımsa onu kullan.
- Beklenen bir durum (boş liste, olmayan kullanıcı): bu hata değil, `<If>` ya da `<Switch>` işidir.

## Nasıl çalışır

`Try` canlı bir bölge döndürür. İçeriği, hata yakalayan bir sahibin içinde yaratılır:

1. **Normal durum:** çocuklar yaratılır. Onları yaratırken ya da sonra onlara ait bir effect ya da computed'da fırlatılan
   hata, veya bir `async` bileşenin reddedilen sözü, yukarıdaki en yakın sınıra gider: buraya.
2. **Hatada:** hata saklanır (`log={false}` değilse `console.error` ile yazılır), bölge yeniden değerlendirilir, çocukların
   **tüm alt ağacı atılır** (dinleyiciler, effect'ler, temizlikler) ve yedek içerik çizilir.
3. **Sıfırlama:** fonksiyon olan `fallback`, `(error, reset)` alır. `reset()` hatayı temizler ve çocuklar sıfırdan (yeni
   durumla) yeniden yaratılır.
4. **Yükleme:** `loading` verildiğinde içerideki her `async` bileşen ve `async function*`'ın ilk değeri, varsayılan
   gösterge yerine onu gösterir. `loading` yoksa varsayılan, küçük bir döner göstergedir (`.m-loading`, `role="status"`). Ekran okuyucu etiketi her
   dilde İngilizce "Loading" sözcüğüdür (çevirisi olmayan en küçük paketin parçasıdır): uygulamanın dilinde okunsun diye
   `loading`'e kendi düğümünü ver, örneğin `<Loader />` (çevrilir) ya da `` <p>{t`Siparişler yükleniyor…`}</p> ``.

`fallback` verilmezse varsayılan kutu (`.m-error`, `role="alert"`) hata iletisini ve bir **Retry** düğmesini gösterir
(düğme metni sayfanın diline çevrilir; başka bir ifade ya da marka için kendi `fallback`'ini ver). Olay işleyicilerindeki hatalar yakalanmaz:
bileşen ağacının dışında çalışırlar; oldukları yerde ele al (`try / catch`) ya da `action` (hata bildirimi gösterir) veya
`mutation` (`.error()`) kullan.

## Prop'lar

- `fallback`: hatada gösterilecek şey: düğüm, metin ya da `(error, reset) => content` fonksiyonu. Varsayılan: Retry
  düğmeli yerleşik hata kutusu.
- `loading`: async çocuklar beklerken gösterilecek şey: düğüm, metin ya da fonksiyon. Varsayılan: yerleşik gösterge.
- `log` (`boolean`, varsayılan `true`): `false`, yakalanan hatalar için `console.error` çağrısını kapatır.
- `children`: korunan içerik.

## Örnek

```tsx
import { Try } from "march";

// an async component: it awaits its data before it returns anything to draw
async function Orders(props: { customerId: string }) {
  const res = await fetch(`/api/orders?customer=${props.customerId}`);
  if (!res.ok) throw new Error(`Orders failed (${res.status})`);
  const orders: { id: number; total: number }[] = await res.json();
  return <ul>{orders.map((o) => <li>#{o.id}: {o.total}</li>)}</ul>;
}

function Profile(props: { id: string }) {
  return <section>
    <h2>Orders</h2>
    <Try
      loading={<p>Loading orders…</p>}
      fallback={(err, retry) => (
        <div role="alert">
          <p>Could not load orders: {(err as Error).message}</p>
          <button on:click={retry}>Try again</button>
        </div>
      )}>
      <Orders customerId={props.id} />
    </Try>
  </section>;
}
```

## Sık yapılan hatalar

- `Try`'ın hata veren bir tıklama işleyicisini yakalamasını beklemek: yalnızca çizimdeki, effect'lerdeki, computed'lardaki
  ve async bileşenlerdeki hataları görür.
- `Try` ile çocukları arasında durum paylaşıp yeniden denemede kalmasını beklemek: çocuklar baştan kurulur; durumu sınırın
  dışında tut.
- Her küçük öğeyi sarmak: her biri için ayrı yedek içerik gürültüdür. Anlamlı birimler seç.
- `loading`'i unutup göstergenin nereden geldiğini merak etmek: her async bileşen için varsayılan gösterge kullanılır.
