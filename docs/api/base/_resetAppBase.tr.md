`_resetAppBase()`, önbellekteki uygulama kökünü **ve** `setAppBase()` ile verilmiş değeri unutturur; böylece sonraki
`appBase()`, `appBaseUrl()` ya da `appUrl()` çağrısı kökü baştan tespit eder. Testler için ve belgenin `<base>` öğesinin
kök okunduktan sonra değiştiği nadir durum için vardır.

## Ne zaman kullanılır

- **Testler:** bir testin `setAppBase()` çağrısı ya da sahte `<base href>` değeri sonrakine sızmasın diye `beforeEach` /
  `afterEach` içinde çağır.
- `<base href>` değerini bilerek yeniden yazan bir sayfa betiği ve March'ın yeni kökü görmesi gereken durum.
- Baştaki alt çizgi iç yardımcı olduğunu gösterir: normal uygulama kodunda çağırma. Kökü değiştirmek için
  `setAppBase(base)` kullan; otomatik tespite dönmek için `setAppBase(null)` yeterlidir, özel değer için aynı işi görür.

## Nasıl çalışır

İki modül değişkenini sıfırlar: önbellekteki `URL` "henüz aranmadı" durumuna döner, özel taban `null` olur. O anda hiçbir
şey okunmaz ya da hesaplanmaz; iş bir sonraki `appBaseUrl()` çağrısında tembelce yapılır. Kökü zaten kopyalamış şeyler
(daha önce kurulmuş yönlendirici, sakladığın bir `URL`) güncellenmez.

## Dönüş değeri

`void`.

## Örnek

```ts
import { describe, it, expect, afterEach } from "vitest";
import { setAppBase, appBase, _resetAppBase } from "march/base";

describe("base path", () => {
  afterEach(() => _resetAppBase()); // keep tests independent

  it("honours a custom base", () => {
    setAppBase("/admin/");
    expect(appBase()).toBe("/admin");
  });
});
```

## Sık yapılan hatalar

- Tabanı "tazelemek" için üretim kodunda çağırmak: `setAppBase()` değerini de siler.
- Var olan yönlendiricinin takip etmesini beklemek: yönlendiriciyi yeniden kur.
