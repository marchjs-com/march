`clearThrottleRequests()`, sınırlayıcının hatırladığı istek listesini (`throttleRequests()`'in döndürdüğü ve
`<NetworkThrottle />` şelalesinin çizdiği liste) boşaltır ve her `onThrottle()` dinleyicisine haber verir. Panelin çöp
kutusu düğmesi bunu çağırır.

## Ne zaman kullanılır

- Bir ölçümden ya da test senaryosundan önce, `throttleRequests()` yalnızca o turun isteklerini içersin diye.
- Kendi istek günlüğündeki bir "Temizle" düğmesi için.

Yalnızca günlüğü değiştirir. Yoldaki istekler çalışmaya ve yavaşlatılmaya devam eder; ağ profiline dokunulmaz, onun
için `setThrottle(null)` kullan.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { clearThrottleRequests, throttleRequests, onThrottle } from "march/ui";

// A tiny request counter that resets with a button
const stop = onThrottle(() => { counter.textContent = String(throttleRequests().length); });
clearButton.addEventListener("click", clearThrottleRequests);   // the counter shows 0 right away
```

## Sık yapılan hatalar

- İstekleri iptal etmesini ya da ağı sıfırlamasını beklemek: yalnızca günlüğü unutur.
- Temizlediğin anda yolda olan bir istek listede artık bulunmaz; bittiğinde kendi kaydını günceller, ama o kayıt artık
  gösterilmez.
