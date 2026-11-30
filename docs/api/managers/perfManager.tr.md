`perfManager`, performans yöneticisinin yaşam döngüsü tutamacıdır: `perf()`'in arkasındaki nesne. `perf()` sana ölçen örneği
verir; `perfManager` o örneğin var olup olmadığını ve hangi seçeneklerle çalıştığını yönetir. Normal kod `perf()` ve
`configurePerf()` kullanır; tutamacı testler, geliştirici araçları ya da çıkış temizliği için kullan.

## Ne zaman kullanılır

- Ölçmek için: `perf()`.
- Seçenekleri değiştirmek için: `configurePerf({ keep: 200, prefix: "app:" })`; bu, `perfManager.configure(...)`'tır.
- Gözlemcileri (`PerformanceObserver`) durdurmak ya da çalıştıklarını kontrol etmek için: `perfManager.dispose()` /
  `perfManager.alive()`.

## Üyeler

- `name`: `"perf"`; olaylarının önekidir (`perf:vital`, `perf:measure`, `perf:longtask`).
- `get()`: ilk çağrıda oluşturulan örnek (gözlemciler bu anda başlar). Tepkiseldir; bağlamalar yeniden yapılandırılmış
  örneği izler.
- `alive()`: örnek var mı.
- `config()`: güncel seçenekler. `keep`, `measures()`'ın tuttuğu ölçüm sayısıdır (varsayılan 50); `prefix`, tarayıcı zaman
  çizelgesindeki her işaret ve ölçüm adının önüne konur (varsayılan `"m:"`).
- `configure(partial)`: seçenekleri birleştirir, canlı örneği kapatır ve sonraki `get()`'in yenisini kurmasını sağlar.
  Vital'ler, ölçümler ve uzun görev sayısı yeniden boştan başlar.
- `dispose()`: gözlemcilerin bağlantısını keser ve rapor dinleyicilerini temizler; sonraki `get()` her şeyi yeniden başlatır.

## Örnek

```ts
import { perfManager, configurePerf, perf } from "march/managers";

configurePerf({ prefix: "shop:", keep: 100 });

perf().mark("checkout:start");          // timeline entry "shop:checkout:start"
console.log(perfManager.alive());       // true
console.log(perfManager.config().keep); // 100

perfManager.dispose();                  // observers disconnected, values forgotten
```

## Sık yapılan hatalar

- Veri topladıktan sonra yapılandırıp verinin kalmasını beklemek: örnek yeniden oluşturulur.
- Ölçmek için yönetici nesnesini kullanmak: `perf()` çağır.
