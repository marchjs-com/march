`resolveFeatures(def, own)`, iki `features` prop'unu çalıştırılacak somut özellik listesine çevirir. `def` düzenin
varsayılanıdır (bir varyantın `features`'ı), `own` kullanıldığı yerde verilendir. Layout sistemindeki her `features`
prop'unun arkasındaki kural budur; Layout üzerine kurulan bileşenler (`Page` gibi) aynı kuralı uygulasın diye dışa
açılmıştır. Uygulama kodu genelde yalnızca Layout'a ya da Page'e `features` verir, bunu hiç çağırmaz.

## Nasıl çalışır

Her iki taraf üç biçimden biri olabilir; sonuç `own`'un biçimine bağlıdır:

- **Hiçbir şey** (`own` `undefined`): çözülmüş varsayılanlar.
- **Bir işlev** `(defaults) => liste`: çözülmüş varsayılanlarla çağrılır; döndürdüğü liste sonuçtur.
- **Bir özellik listesi**: varsayılanların tamamen yerine geçer.
- **Bir ayar nesnesi** `{ ad: true | false | seçenekler | işlev }`:
  - varsayılan da ayar nesnesiyse ikisi ada göre birleşir (`own` kazanır), sonra her girdi kurulur: `true` kayıtlı
    özelliği `{}` ile, bir nesne kayıtlı özelliği o seçeneklerle verir, bir işlev o adla olduğu gibi kullanılır,
    `false` / `undefined` dışarıda kalır;
  - varsayılan bir liste ya da işlevse, adı `own`'da geçen varsayılan özellikler çıkarılır ve `own`'un girdileri
    eklenir (`{ scrollToTop: false }` onu kaldırır, `{ scrollToTop: { threshold: 900 } }` onun yerine geçer).

Kayıtlı özelliği olmayan adlar sessizce atlanır. Ayar içinde verilen bir işlev o adı `featureName` olarak alır (işlev
nesnesinin kendisine damga vurulur).

## Parametreler

- `def` — varsayılan `FeaturesProp` ya da `undefined`.
- `own` — üstüne yazan `FeaturesProp` ya da `undefined`.

## Dönüş değeri

`LayoutFeature[]`: `(api) => temizlik?` işlevleri; çoğu bir `featureName` taşır.

## Örnek

```ts
import { resolveFeatures, scrollToTopFeature } from "march/ui";

const defaults = { scrollToTop: true, routeFocus: true };

resolveFeatures(defaults, { readingProgress: true }); // scrollToTop, routeFocus, readingProgress
resolveFeatures(defaults, { routeFocus: false }); // scrollToTop
resolveFeatures(defaults, [scrollToTopFeature({ threshold: 900 })]); // only that one
resolveFeatures(defaults, (list) => list.filter((f) => f.featureName !== "routeFocus")); // scrollToTop
```

## Sık yapılan hatalar

- Tek bir özellik eklemek için liste vermek: liste yerine geçer. Eklemek ya da aç/kapa için ayar nesnesi kullan.
- Adı yanlış yazmak (`{ readingprogress: true }`): bilinmeyen adlar hata vermeden yok sayılır.
