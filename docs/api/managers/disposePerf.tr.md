`disposePerf()` performans yöneticisini kapatır. Yönetici Core Web Vitals değerlerini (LCP, CLS, INP, FCP, TTFB), user timing
ölçümlerini ve uzun görevleri tarayıcının `PerformanceObserver`'ı ile okur. `disposePerf()` bu gözlemcileri durdurur ve
toplananı unutur. Bir şey döndürmez.

## Ne zaman kullanılır

- Ölçüm artık işe yaramadığında durdurmak (ağır bir yönetim ekranı, analitiği reddetmiş kullanıcı).
- Test temizliği: bir testin raporlayıcıları sonraki testin ölçümlerini almasın.
- `keep` ya da `prefix` değiştirmek: **configurePerf** senin yerine dispose eder.

## Nasıl çalışır

Her `PerformanceObserver`'ı keser ve `onReport` geri çağırmalarını temizler. Vital değerleri, `measures()` listesi ve uzun görev
sayısı örneğin içinde yaşadığı için kaybolur. Tarayıcı kendi tamponladığı kayıtları tutar; bu yüzden sonraki `perf()`
çağrısının kurduğu yeni örnek `buffered: true` ile gözlemler ve LCP, FCP, CLS, INP'yi (tarayıcının hâlâ tuttuğu kadarıyla) ve
TTFB'yi **yeniden hesaplar**; `mark` ve `measure` ile alınan ölçümler listeye geri gelmez. `onReport` ile kaydedilen
raporlayıcılar taşınmaz, yeniden kaydet.

## Örnek

```ts
import { perf, disposePerf } from "march/managers";

const stop = perf().onReport((m) => navigator.sendBeacon("/vitals", JSON.stringify(m)));
await perf().time("load users", () => fetch("/api/users"));

disposePerf();                      // observers disconnected, reporter removed

perf().onReport((m) => console.log(m));   // the new instance replays the vitals it can rebuild
```

## Sık yapılan hatalar

- Raporlayıcının dispose sonrası göndermeye devam etmesini beklemek: yeniden kaydet.
- `measures()`'ı temizlemek için kullanmak: temizleme metodu yok; dispose, boş listeyle başlamanın yoludur.
