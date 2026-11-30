`setAppBase(base)`, uygulamanın kökünü March'ın tespitine bırakmak yerine kendin belirler. Bir yol (`"/app/"`) ya da tam
bir URL ver; otomatik tespite dönmek için `null` ver. Köke bağlı her şey (`appBase()`, `appBaseUrl()`, `appUrl()`,
yönlendiricinin tabanı, parça ön yükleme, tema dosyaları) bir sonraki çağrıdan itibaren yeni değeri kullanır.

## Ne zaman kullanılır

- Tespit uygulamanın nerede yaşadığını bilemiyorsa: HTML, derlemenin meta etiketini taşımayan bir sunucu tarafından
  üretiliyor ya da uygulama başka bir sayfaya gömülmüş ve farklı bir klasörden yükleniyor.
- Uygulamanın verilen bir klasörün "altında" olmasını isteyen bir test.
- Çoğu uygulama bunu hiç çağırmaz: `march build`, tabanı `march.config.js`'ten yazar ve March kendisi bulur. Normal alt
  klasör dağıtımı için bunun yerine `march.config.js` içinde `base` ayarla.

## Nasıl çalışır

Değeri saklar ve önbellekteki kökü temizler. Kök bir sonraki sefer gerektiğinde özel değer diğer tüm kaynakların
(`<base href>`, `<meta name="march-base">`, giriş betiği) önüne geçer. Sonda `/` yoksa eklenir ve değer geçerli sayfa
adresine göre çözülür; yani `"/app"` `https://bu-origin/app/` demektir, `"https://cdn.example.com/site/"` gibi tam bir
URL ise olduğu gibi kullanılır. Ayrıştırılamazsa kök `null` olur.

**`createRouter()`'dan ve ilk `appUrl()` kullanımından önce** çağır; ideal olarak giriş dosyanın ilk satırlarında. Eski
kökü zaten kullanmış şeyler (daha önce kurulmuş bir yönlendirici) hesapladığını korur.

## Parametreler

- `base` — `"/app/"`, `"/app"`, tam bir URL ya da özel değeri silmek için `null`.

## Örnek

```ts
import { setAppBase, appUrl } from "march/base";
import { createRouter } from "march/router";

// the host page serves the app under /portal/ but cannot add the meta tag
setAppBase("/portal/");

createRouter({ routes: { "/": () => import("./pages/home.tsx") } });
appUrl("media/logo.svg"); // "https://example.com/portal/media/logo.svg"

// back to automatic detection
setAppBase(null);
```

## Sık yapılan hatalar

- Yönlendirici kurulduktan sonra çağırmak: yönlendiricinin tabanı geriye dönük değişmez.
- Dosyaları sunan uygulamadan farklı bir uygulamanın yolunu vermek: bağlantılar 404 verir.
- `march.config.js` içindeki `base` yeterliyken bunu kullanmak.
