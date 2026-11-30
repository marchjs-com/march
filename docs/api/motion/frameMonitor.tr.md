`frameMonitor()`, sayfanın ne kadar akıcı çalıştığını izler ve sinyaller olarak bildirir: saniyedeki kare sayısı, düşen
kareler ve uzun görevler. Geliştirici panelleri, performans testleri ve "animasyonum neden takılıyor?" incelemeleri için
bir ölçüm aracıdır; son kullanıcının göreceği bir şey değildir.

## Ne zaman kullanılır

- Canlı FPS gösteren bir hata ayıklama katmanı için.
- Bir animasyonu oynatıp az kare düştüğünü doğrulayan bir test ya da kıyaslama için.
- Takılmanın yavaş karelerden (`drops`) mi yoksa tek bir uzun engelleyici betikten mi (`longTasks`, `longest`)
  kaynaklandığını anlamak için.
- Yalnızca kare başına iş zamanlamak için: `frame()` / `frameLoop()`.

## Nasıl çalışır

Ortak saate `read` aşamasında abone olur ve kendini *essential* olarak işaretler; bu yüzden azaltılmış harekette de
ölçmeye devam eder. Her karede gerçek zamanı (`performance.now()`) bir önceki kareyle karşılaştırır:

- `frames()`, başlangıçtan ya da son `reset()`'ten beri kareleri sayar.
- `interval` × 1,5'ten uzun süren bir kare, eksik kalan karelerini **düşen kare** olarak sayar: 16,7 ms aralıkta 50 ms
  süren kare 2 ekler. Bir saniye ve üzeri boşluklar yok sayılır (arka plan sekmesi, hata ayıklayıcı duraklaması).
- `fps()` her 500 ms'de o penceredeki karelerden yeniden hesaplanır; yarım saniye geçene kadar `0`'dır.
- `longTasks()` ve `longest()`, `longtask` kayıtları için bir `PerformanceObserver`'dan gelir (50 ms'yi aşan görevler).
  Desteklemeyen tarayıcılar (Chromium tabanlı olmayanlar) 0 bildirir.

`fps()`, `longTasks()` ve `longest()` reaktiftir (bir etki ya da JSX içinde okursanız görünüm güncellenir); `drops()` da
reaktiftir ve süren sayıyı döndürür. `frames()` düz bir sayıdır.

## Parametreler

- `options.interval` (ms, varsayılan `1000 / 60`): beklediğiniz kare süresi. 120 Hz hedefte `1000 / 120` kullanın.

## Dönüş değeri

Bir `FrameMonitor`: `fps()`, `drops()`, `longTasks()`, `longest()` (ms, yuvarlanmış), `frames()`, `reset()` (sayaçları
sıfırlar) ve `stop()` (aboneliği keser ve gözlemciyi bırakır).

## Örnek

```tsx
import { onCleanup } from "march";
import { frameMonitor } from "march/motion";

export function FpsBadge() {
  const m = frameMonitor();
  // The monitor keeps measuring until stopped
  onCleanup(() => m.stop());
  return (
    <output class="fps">
      {m.fps()} fps · {m.drops()} dropped · {m.longTasks()} long tasks
    </output>
  );
}
```

## Sık yapılan hatalar

- `stop()`'u unutmak: izleyici her kareye abone kalmaya devam eder.
- `fps()`'i izleyiciyi oluşturur oluşturmaz okumak: ilk yarım saniye 0 gösterir.
- `longTasks()`'ı garanti saymak: Long Tasks API'si olmayan tarayıcılarda her zaman 0'dır.
- Üretimde her ziyaretçi için açık bırakmak: bu bir geliştirme aracıdır.
