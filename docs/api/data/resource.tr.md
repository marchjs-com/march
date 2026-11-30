`resource(fn, options?)`, **önbellek anahtarı olmayan** `query()`'dir: asla önbelleğe alınmayan ve paylaşılmayan reaktif
bir async değer. Her `resource` çağrısı kendi bağımsız isteğini yapar ve kendi veri, yükleme ve hata durumunu tutar. Sahibi olan
bileşene bağlı, bir kerelik veriler için kullan.

## Ne zaman kullanılır

- Paylaşılmaması ya da önbelleğe alınmaması gereken veri: tek kullanımlık jeton, üretilmiş rapor, bu bileşene bağlı sonuç.
- Girdileri fonksiyon içinde okunan sinyaller olan istek: onlar değişince yeniden çalışır.
- Aynı verinin birkaç yerde istenmesi, önbellekten anında gösterilmesi ya da `invalidate` ile tazelenmesi: anahtarlı `query`.

## Nasıl çalışır

`query(fn, { ...options, key: undefined })` çağırır; yani önbellekleme ve anahtar tabanlı paylaşım dışında `query` ile ilgili her
şey geçerlidir:

- Fonksiyonunun **ilk `await`'ten önce** okuduğu sinyaller izlenir; biri değişince önceki istek iptal edilir ve fonksiyon
  yeniden çalışır. `await`'ten sonra okunan hiçbir şey izlenmez.
- Fonksiyon `{ signal }` alır; `fetch`'e ver.
- Dönen değer `query` ile aynı biçimdedir: `r()`, `r.loading()`, `r.error()`, `r.refreshing()`, `r.state()`, `r.refetch()`,
  `r.mutate()`, `r.data`.
- Yeniden deneme, `poll`, `refetchOnFocus`, `enabled`, `initial` ve `onError` `query`'deki gibi çalışır. Taze ya da bayat olacak
  bir önbellek olmadığı için `staleTime` ve `keep` etkisizdir.
- `invalidate()` ona ulaşmaz (anahtarı yoktur).
- Her şey sahibiyle (bileşen) birlikte temizlenir.

## Parametreler

- `fn` — `({ signal }) => value | Promise<value>`.
- `options` — `key` dışında `query` ile aynı.

## Dönüş değeri

Bir `Query<T>`.

## Örnek

```tsx
import { resource } from "march/data";

export function Weather(props: { city: string }) {
  // re-runs by itself when props.city changes (the read happens before the first await)
  const weather = resource<{ temp: number }>(async ({ signal }) => {
    const res = await fetch(`/api/weather?city=${encodeURIComponent(props.city)}`, { signal });
    return res.json();
  }, { refetchOnFocus: false });

  return <p>{() => (weather.loading() ? "Loading…" : `${weather()?.temp}°C in ${props.city}`)}</p>;
}
```

## Sık yapılan hatalar

- Aynı fonksiyonlu iki `resource` çağrısının tek isteği paylaşmasını beklemek: paylaşmazlar; anahtarlı `query` kullan.
- `await`'ten sonra sinyal okuyup yeniden çalışma beklemek.
- `invalidate("x")`'in onu tazelemesini beklemek.
