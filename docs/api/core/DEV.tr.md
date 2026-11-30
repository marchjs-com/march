`DEV`, March'ın **geliştirme uyarılarının** şalter kutusudur. March geliştirirken sık yapılan hataları denetler (örneğin
"`computed` içinde sinyal yazdın" ya da "`onCleanup` bileşen dışında çağrıldı") ve bunları `DEV.warn` ile bildirir. `DEV`
bu bildirimleri kapatmanı ya da başka bir yere (kendi günlükçüne, her uyarıda başarısız olması gereken bir teste)
yönlendirmeni sağlar.

## Ne zaman kullanılır

- March uyarı verdiğinde bir test başarısız olsun: `DEV.warn = (...args) => { throw new Error(args.join(" ")); }`.
- Gürültülü bir üçüncü taraf bölge uyarı veriyor ve düzeltene kadar sessizlik istiyorsun: `DEV.enabled = false`.
- Uyarılar bir hazırlık (staging) derlemesinde hata raporlayıcına gitsin.
- Sıradan uygulama kodunda gerekmez; varsayılanları bırak.

## Nasıl çalışır

`DEV` iki alanlı düz bir nesnedir:

- `enabled` (`boolean`, varsayılan `true`) — `false` olunca March, buna bağlı uyarıları atlar.
- `warn(...args)` — uyarıyı alan fonksiyon. Varsayılanı `console.warn("[march]", ...args)`'dır. Uyarıları yönlendirmek
  için değiştir; her seferinde yeniden okunur, yeni fonksiyon atamak hemen etki eder.

Üretim derlemeleri daha da ileri gider: March derleme eklentisi (`march build` ve CDN derlemesi)
`globalThis.__MARCH_DEV__`'i `false` tanımlar ve yalnız geliştirmeye ait her blok (uyarılar, argüman denetimleri, hatalarda
bileşen adları) **pakete hiç girmez**. `DEV` orada yine vardır ama kimse çağırmaz; maliyeti sıfırdır ve değiştirmenin etkisi
yoktur. `__MARCH_DEV__`'in tanımsız olduğu yerlerde (script etiketi, testler, geliştirme sunucusu) denetimler korunur.

Her şey `DEV.enabled`'a bakmaz: bazı denetimler yalnız `__MARCH_DEV__`'e bakar ve kesin hatalar (örneğin geçersiz özel öğe
adı) ne olursa olsun fırlatılır.

## Örnek

```ts
import { DEV } from "march";

// in a test setup file: any March warning fails the test that caused it
DEV.warn = (...args: unknown[]) => {
  throw new Error(`March warned: ${args.map(String).join(" ")}`);
};

// or: quiet while you migrate old code, then turn it back on
DEV.enabled = false;
// ...
DEV.enabled = true;
```

## Sık yapılan hatalar

- Uyarıları "gizlemek" için üretim kodunda `DEV.enabled = false` yazmak: üretim derlemelerinde zaten yoklar.
- `DEV.warn`'ı ek argüman kabul etmeyen bir fonksiyonla değiştirmek: March bir ileti ve çoğu zaman bir değer geçirir.
- Uyarıları uygulama mantığı olarak kullanmak: yalnız geliştirmede vardırlar ve metinleri değişebilir.
