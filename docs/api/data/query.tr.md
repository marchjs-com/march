`query`, bir sunucudan (ya da herhangi bir async fonksiyondan) veri yükler ve onu arayüzüne yükleme ve hata durumlarıyla
birlikte **reaktif bir değer** olarak verir. Verinin nereden geldiğini sen tarif edersin; March isteği çalıştırır, sonucu
önbelleğe alır, aynı şeyi isteyen bileşenler arasında paylaştırır, geçici hataları yeniden dener, pencere odağı geri
gelince yeniden çeker ve artık istenmeyen istekleri iptal eder. Veri katmanının okuma tarafıdır; yazma tarafı `mutation`'dır.

## Ne zaman kullanılır

- Bir bileşende sunucu verisini göstermek: liste, profil, arama sonuçları.
- Sinyallere bağlı veri (sayfa numarası, filtre): sorgu onlar değişince kendiliğinden yeniden çalışır.
- Veri göndermek (oluştur, güncelle, sil): **`mutation`**, ardından sorguları tazelemek için `invalidates`.
- Paylaşım ve önbellek gerektirmeyen, koddan bir kez başlatılan istek: **`resource`** ya da doğrudan `fetchJson`.

## Nasıl çalışır

`query(url)`, URL'yi JSON olarak çeker ve URL'yi önbellek anahtarı yapar. `query(fn, options)` async fonksiyonunu çalıştırır;
fonksiyon `{ signal }` alır (bir `AbortSignal`; eski isteğin iptal edilmesi için `fetch`'e ver).

Dönen `Query` çağrılabilirdir: `users()` veridir (`initial` verilmedikçe ilk sonuca kadar `undefined`). Metotları reaktiftir:
`loading()`, `error()`, `refreshing()`, `state()` (`"loading" | "error" | "ready"`) ve `data` (sinyalin kendisi). Zorunlu
çağrılar: `refetch()` ve `mutate(değer | (prev) => next)` (istek yapmadan veriyi ve önbelleği ayarlar).

- **Bağımlılıklar.** `key` varsa March anahtar fonksiyonunu izler (`key: () => ["users", $page]`); fonksiyonun izlenmeden
  çalışır ve sonuçlar anahtara göre önbelleğe alınır. **Anahtarsız** sorguda fonksiyonunun ilk `await`'ten önce okuduğu
  sinyaller izlenir ve değişince sorgu yeniden çalışır; hiçbir şey önbelleğe alınmaz ya da paylaşılmaz.
- **Önbellek ve paylaşım.** Aynı anahtarlı sorgular veriyi ve süren isteği paylaşır (tek ağ çağrısı). Önbellekteki sonuç
  hemen gösterilir. `staleTime`'dan eskiyse arka planda yeniden çekilir ve `refreshing()` true olur (stale-while-revalidate);
  `staleTime` varsayılanı 0'dır.
- **Anahtar değişimi.** Yeni anahtar yüklenir (ya da önbellekten okunur). `keep: true` ile eski veri kalır ve
  `refreshing()` true olur; yoksa `loading()` true olur ve eski anahtarın verisi artık gösterilmez (yeni sonuç gelene dek `initial`
  ya da `undefined`).
- **Yeniden deneme.** Başarısız istekler `retry` kez (varsayılan 2) artan beklemeyle (300, 600 ms) yeniden denenir; yalnızca
  geçici hatalarda: ağ hataları, HTTP 408, 429, 5xx. İptal edilmiş istekler asla yeniden denenmez ve bildirilmez.
- **Tazeleme.** `refetchOnFocus` (varsayılan true), sekme odağı geri alınca yeniden çeker (saniyede en fazla bir kez, gizliyken
  çekmez). `poll`, sekme görünürken her N ms'de yeniden çeker.
- **Temizlik.** Sahibi (bileşen) yok olunca istek iptal edilir, dinleyiciler ve zamanlayıcılar kaldırılır.

## Seçenekler

- `key` — önbellek anahtarı: string, JSON'a çevrilebilir değer ya da onu döndüren fonksiyon.
- `initial` — ilk sonuçtan önce gösterilecek veri. Sonuç gelene dek `loading()` yine true'dur.
- `retry` — yeniden deneme sayısı (varsayılan `configure`'dan, 2).
- `staleTime` — önbellekteki sonucun kaç ms taze sayılacağı (varsayılan 0).
- `refetchOnFocus` — varsayılan true.
- `poll` — ms cinsinden aralık.
- `keep` — anahtar değişince eski veriyi (`refreshing` olarak) koru.
- `enabled` — `() => boolean`; false iken hiçbir şey çekilmez (ve `loading()` false olur). İzlenir.
- `onError` — hata ile çağrılır; `configure`'daki genel olanı geçersiz kılar.

## Örnek

```tsx
import { query } from "march/data";
import { For, If } from "march";

type User = { id: number; name: string };

export function Users() {
  let $page = 1;
  // key is tracked: changing $page loads the new page; old pages stay cached
  const users = query<User[]>(({ signal }) =>
    fetch(`/api/users?page=${$page}`, { signal }).then((r) => r.json()),
    { key: () => ["users", $page], keep: true, staleTime: 30_000 });

  return (
    <section aria-busy={users.loading()}>
      <If when={users.error()}><p role="alert">Could not load users.</p></If>
      <ul>
        <For each={users() ?? []}>{(u) => <li>{u().name}</li>}</For>
      </ul>
      <button on:click={() => $page++} disabled={users.refreshing()}>Next page</button>
    </section>
  );
}
```

## Sık yapılan hatalar

- `fetch`'e `signal` vermeyi unutmak: sorgu ilerledikten sonra bile istek tamamlanır.
- Anahtarsız sorguda `await`'ten sonra sinyal okumak: izlenmezler. `key` kullan.
- Farklı veriler için aynı anahtarı kullanmak: tek önbellek girdisini paylaşırlar.
- Sonraki sayfa yüklenirken eskisinin kalmasını beklemek: bunu yalnız `keep: true` yapar; yoksa yeni anahtar yanıtlayana
  dek veri boştur (ya da `initial`).
