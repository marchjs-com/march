`disposeFlags()` özellik bayrağı (feature flag) yöneticisini kapatır. Bayrak yöneticisi bu kullanıcı için hangi özelliklerin
açık olduğuna karar verir (sabit değerler, kademeli açılım, A/B varyantları, uzak değerler, yerel geçersiz kılmalar).
`disposeFlags()` yüklenmiş durumu unutur ve bir şey döndürmez.

## Ne zaman kullanılır

- Test temizliği: bir testteki uzak değerler sonraki testi etkilemesin.
- Girişten sonra bayrak kümesini yeniden yüklemek: dispose et, sonra yeni kullanıcının değerleriyle `flags().load(...)`.
- Kuralları, kullanıcı kimliği kaynağını ya da geçersiz kılma anahtarını değiştirmek: **configureFlags** senin yerine dispose eder.

## Nasıl çalışır

Bayrak yöneticisi dinleyici ya da zamanlayıcı bağlamaz; dispose yalnızca örneği bırakır. Kaybolanlar: `load(...)`'a verdiğin
uzak değerler ve hangi bayrakların analitiğe "maruz bırakıldığı" kaydı (yani sonraki ilk okumada `flags:exposure` yeniden
tetiklenir). Kalanlar: `configureFlags` kuralları, depolamada `overrideKey` altında (varsayılan `flags.override`)
saklanan yerel geçersiz kılmalar ve kayıtlı rastgele kullanıcı kimliği. Sonraki `flags()` çağrısı yöneticiyi bunlardan
yeniden kurar. `<div feature:name>` bağlamaları yöneticiyi erişici üzerinden okur ve yeni örneği izler.

## Örnek

```ts
import { flags, configureFlags, disposeFlags } from "march/managers";

configureFlags({ flags: { newCheckout: false } });
flags().load({ newCheckout: true });          // remote value wins over the rule
console.log(flags().on("newCheckout"));       // true

disposeFlags();                               // remote values forgotten

console.log(flags().on("newCheckout"));       // false: back to the rule
```

## Sık yapılan hatalar

- Geçersiz kılmaların kaybolmasını beklemek: depolamada saklanırlar; `flags().clearOverrides()` kullan.
- Dispose sonrası `load(...)`'ı yeniden çağırmayı unutmak: bayraklar kurallarına döner.
