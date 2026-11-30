`backoff(n, options?)`, `n`. yeniden bağlanma denemesinden önce kaç milisaniye bekleneceğini döndürür. Bekleme üstel olarak
büyür (her başarısızlıkta ikiye katlanır) ve bir tavana kadar çıkar; rastgele bir sapma (jitter) istemcileri dağıtır, böylece
sunucu yeniden başladığında binlerce tarayıcı aynı anda yeniden bağlanmaz. `ManagedSocket` yeniden bağlanmalar için
kullanır; kendi yoklama ya da yeniden deneme döngülerinde de kullanabilirsin.

## Parametreler ve dönüş değeri

- `n` — deneme numarası; ilk yeniden deneme için `0`.
- `options.min` — 0. denemenin bekleme süresi, ms. Varsayılan `500`.
- `options.factor` — her denemede çarpan. Varsayılan `2`.
- `options.max` — sapmadan önceki tavan, ms. Varsayılan `30000`.
- `options.jitter` — 0 ile 1 arası bir oran. Sonuç, temel beklemenin `1 - jitter` ile `1 + jitter` arasında rastgele bir
  sayıyla çarpımıdır. Varsayılan `0.3`; kesin değerler için `0` ver.
- Yuvarlanmış tam sayı milisaniye döndürür. Sapma yüzünden sonuç `max`'ın biraz üstüne çıkabilir.

Varsayılanlarla temel beklemeler 500, 1000, 2000, 4000, 8000, 16000, 30000, 30000 … ms'dir.

## Örnek

```ts
import { backoff, net } from "march/net";

backoff(0, { jitter: 0 });   // 500
backoff(3, { jitter: 0 });   // 4000
backoff(10, { jitter: 0 });  // 30000 (capped)
backoff(2);                  // 1400 to 2600 (2000 ± 30%)

// A polling loop that slows down while the server is failing
export async function pollUntilOk(url: string) {
  for (let attempt = 0; ; attempt++) {
    try { return await net.get(url, { retry: false }); }
    catch { await new Promise((r) => setTimeout(r, backoff(attempt, { min: 1000, max: 20_000 }))); }
  }
}
```

## Sık yapılan hatalar

- Sayacı 1'den başlatıp en kısa beklemeyi atlamak: ilk yeniden deneme `n = 0`'dır.
- Çok sayıda istemci için `jitter: 0` kullanmak: hepsi yine birlikte dener.
- Sonucun `max`'ı asla aşmayacağını beklemek: sapma tavandan sonra uygulanır.
