`rateLimit()`, hız sınırı yöneticisinin örneğini döndürür: çağrıları yavaşlatmanın üç yolu için tek yer. Debounce
("kullanıcı yazmayı bırakana kadar bekle"), throttle ("en çok 100 ms'de bir") ve kota ("dakikada 3 dışa aktarma, tüm
uygulama için ortak"). Zamanlayıcılar onları oluşturan bileşenle birlikte temizlenir, bekleme durumu tepkiseldir; böylece
arayüz "kaydediliyor..." ya da "12 sn sonra tekrar dene" gösterebilir.

## Ne zaman kullanılır

- Yazarken arama ya da otomatik kayıt: `debounce`.
- Kaydırma, yeniden boyutlandırma ya da işaretçi hareketi işleyicileri: `throttle`.
- Tüm uygulamada geçerli olması ya da kullanıcıya gösterilmesi gereken sınır: `quota` ya da `limit`.
- Sunucu yavaşlamanı söyledi (Retry-After'lı 429): `pause`.

## Nasıl çalışır

`debounce(fn, ms, opts?)` ve `throttle(fn, ms, opts?)`, ek özellikli bir fonksiyon (`Limited`) döndürür: `cancel()`
bekleyen çağrıyı atar, `flush()` hemen çalıştırır, `pending()` çağrı beklerken true olan tepkisel bir boolean'dır. Bir
bileşen ya da etki çalışırken oluşturulurlarsa bekleyen çağrı o sahip kapanınca iptal edilir.

- Debounce, `ms` sessizlikten sonra `fn`'i son argümanlarla çalıştırır. `leading: true` yığının başında da çalıştırır;
  `maxWait` uzun bir yığında en az bu sıklıkta çalışmayı zorlar.
- Throttle `ms` içinde en çok bir kez çalışır. Varsayılan olarak ilk çağrıda (`leading`) ve pencereden sonra son
  argümanlarla bir kez daha (`trailing`) çalışır; ikisi de kapatılabilir.
- `quota(key, { limit, per })` kayan penceredir: son `per` süresinde (ms ya da `"10s"`, `"1m"`, `"1h"`) en çok `limit`
  birim. Kotalar anahtar bazında ortaktır: bir anahtarın seçeneklerini ilk çağrı belirler, sonraki çağrılar aynı kotayı
  döndürür. `take(n = 1)` birim harcar, sınır aşılmışsa ya da duraklatılmışsa `false` döner; `remaining()` tepkiseldir ve
  zaman geçtikçe kendiliğinden artar; `resetIn()` bir birim boşalana kadar ms; `reset()` temizler.
- `limit(key, opts, fn)`, `fn`'i yalnızca kotada yer varken çalışacak şekilde sarar; yoksa `undefined` döner.
- `pause(key, ms)`, anahtarı `key` olan ya da `key:` ile başlayan her kotayı bekletir (`pause("api", 30_000)`,
  `"api:/export"`'u da bekletir).
- `quotas()` kullanımdaki kotaları listeler. Olaylar: `rate:take`, `rate:blocked`, `rate:reset`, `rate:pause`.

## Örnek

```tsx
import { rateLimit } from "march/managers";

export function Search() {
  const r = rateLimit();
  let $query = "";
  const run = r.debounce((q: string) => fetch(`/api/search?q=${encodeURIComponent(q)}`), 300);
  const exportQ = r.quota("export", { limit: 3, per: "1m" });

  return (
    <>
      <input on:input={(e) => { $query = e.currentTarget.value; run($query); }} />
      <span>{run.pending() ? "searching..." : ""}</span>
      <button
        on:click={() => (exportQ.take() ? startExport() : alert(`Try again in ${Math.ceil(exportQ.resetIn() / 1000)} s`))}
      >
        Export ({exportQ.remaining()} left)
      </button>
    </>
  );
}
```

## Sık yapılan hatalar

- Debounce'lu fonksiyonu işleyici içinde ya da her çizimde oluşturmak: her çağrı yeni bir zamanlayıcıdır. Bir kez oluştur.
- İkinci bir `quota("x", { limit: 10, ... })` çağrısının ilkini değiştirmesini beklemek: seçenekleri ilk çağrı belirler.
- Kotayı güvenlik önlemi saymak: bellekte ve sekme başınadır; sınırı sunucu uygulamalıdır.
