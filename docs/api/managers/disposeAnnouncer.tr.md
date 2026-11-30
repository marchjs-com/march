`disposeAnnouncer()` anons yöneticisini kapatır. Anons yöneticisi, ekran okuyucuların odağı oynatmadan "Kaydedildi" ya da
"3 sonuç" gibi mesajları duymasını sağlayan görünmez canlı bölge çiftidir. `disposeAnnouncer()` bu bölgeleri sayfadan
kaldırır ve örneği unutur. Bir şey döndürmez.

## Ne zaman kullanılır

- Test temizliği: bir testin gizli bölgeleri ve mesaj geçmişi diğerine geçmesin.
- Açık kalan bir sayfadan gömülü uygulamayı kaldırmak.
- Seçenekleri (`clearAfter`, `historySize`, `dedupeMs`) değiştirmek: bunu **configureAnnouncer** senin yerine yapar.

## Nasıl çalışır

Canlı örnek varsa bekleyen temizleme zamanlayıcılarını iptal eder, iki bölgeyi (`polite` ve `assertive`, `fx` katman
bandında) taşıyan katmanı kapatır; böylece bölgeler DOM'dan çıkar. Geçmiş boşaltılır. Kısa gecikmesini bekleyen mesajlar
okunmaz. Sonraki `announce(...)` yeni örnek ve yeni bölgeler kurar; kurtarılması gereken bir "durmuş" hâl yoktur. Canlı
örnek yokken çağrı hiçbir şey yapmaz.

## Örnek

```ts
import { announce, announcer, disposeAnnouncer } from "march/managers";

announce("Saved");
console.log(announcer.history().length); // 1

disposeAnnouncer();                      // regions removed from the page, history gone

announce("Saved again");                 // a new instance and new regions are created
console.log(announcer.history().length); // 1 again, not 2
```

## Sık yapılan hatalar

- Bir mesaj okunurken dispose edip bitmesini beklemek: bölgeler hemen kaldırılır.
- Sayfa (route) değişince çağırmak: anons yöneticisi uygulama geneldir ve ucuzdur; çalışır bırak.
