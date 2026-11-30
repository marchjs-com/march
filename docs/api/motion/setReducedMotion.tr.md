`setReducedMotion`, azaltılmış hareket tercihini tüm uygulama için geçersiz kılar: `true` zorla açar, `false` zorla
kapatır, `null` denetimi işletim sisteminin ayarına geri verir. Uygulama içi "Hareketi azalt" anahtarı, testler ve
sistemden bağımsız karar vermek istediğiniz kiosk ya da düşük güç kipleri için tasarlanmıştır.

## Ne zaman kullanılır

- Ayarlar sayfasında bir hareket anahtarı varsa: değişince `setReducedMotion(on)`, "Sistemi izle" seçeneği için
  `setReducedMotion(null)` çağırın.
- Test belirleyici, anlık animasyonlar istiyorsa: kurulumda `setReducedMotion(true)`.
- Yalnızca mevcut durumu okuyacaksanız: `reducedMotion()` kullanın.

## Nasıl çalışır

Fonksiyon değeri bir geçersiz kılma sinyalinde saklar; `reducedMotion()` geçersiz kılma `null` değilse onu, değilse
canlı sistem tercihini döndürür. Ayar yapıldığında `reducedMotion()`'ı reaktif okuyan her şey yeniden çalışır ve
`<html>` üzerindeki `data-m-reduced` özniteliği güncellenir; March'ın ürettiği CSS animasyonları da böylece izler.
Çalışmakta olan animasyonlar geri sarılmaz: etki bundan sonra başlayan animasyonda görünür. Ayar yalnızca bellekte
tutulur; sayfa yenilenince kalmasını istiyorsanız kendiniz saklayın (örneğin `persist` ile) ve açılışta
`setReducedMotion`'ı yeniden çağırın.

## Parametreler

- `on` — `true` azalt, `false` azaltma (sistem istese bile), `null` yeniden sistemi izle.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { setReducedMotion, reducedMotion } from "march/motion";
import { Switch } from "march/ui";

function MotionSetting() {
  // start from what the app currently does
  let $reduce = reducedMotion();
  const change = (on: boolean) => {
    $reduce = on;
    // an explicit choice wins over the system preference
    setReducedMotion(on);
  };
  return <Switch checked={$reduce} onChange={change} label="Reduce motion" />;
}
```

## Sık yapılan hatalar

- "Sistemi izle" demek isterken `false` vermek: daha az hareket isteyenler için animasyonları zorla açar. `null`
  kullanın.
- Zaten oynayan bir animasyonu durduracağını beklemek: sonradan başlayan animasyonları etkiler.
- Seçimin hatırlanacağını varsaymak: sayfa yenilenene kadar bellekte kalır.
