`_router` yönlendiricinin iç durum nesnesidir. Yalnızca yönlendiricinin kendi tembel modüllerinin (`router/extras.ts` ve
adlandırılmış outlet modülü) dosya sınırları ötesinde aynı duruma ulaşabilmesi için dışa açılmıştır. Genel API değildir
ve biçimi her sürümde değişebilir.

## Ne zaman kullanılır

Uygulama kodunda asla. Bunun yerine genel fonksiyonları kullan:

- geçerli rota: `route()`, `path()`, `params()`, `query()`, `hash()`;
- meşgul bayrağı: `navigating()`; geçerli gezinmenin iptal sinyali: `navigationSignal()`;
- bir yere gitmek: `navigate()`, `back()`, `openOutlet()`, `closeModal()`;
- değişikliklere tepki vermek ya da engellemek: `onRouteChange()`, `beforeLeave()`.

## Nasıl çalışır

Yönlendiricinin tekil parçalarını tutan düz bir nesnedir: `S` sinyalleri (yol, arama, hash, eşleşme, bekleyen,
modal hedef ve adlandırılmış outlet yuvaları, geçerli `AbortController`), yardımcılar (`slot`, `matchRoute`, `loadRoute`,
`matchTo`, `stripBase`, `pageKey`), varsayılan görünümler (`notFoundComp`, `forbiddenComp`, `routeError`), `beforeLeave`
denetimleri kümesi (`leaveGuards`) ve içeriği en son değişen outlet'in `depth()`'i. Açılış parçasını küçük tutmak için
ayrılan yönlendirici modülleri bu durumu onun üzerinden okuyup yazar. Sayfa başına tek yönlendirici olduğundan sayfa
başına tek böyle durum vardır; `_resetRouter()` testler için onu temizler.

## Örnek

```ts
// Library-internal code only. In an app, use the public functions:
import { route, path } from "march/router";

effect(() => console.log("now on", path(), route()?.route.pattern));
```

## Sık yapılan hatalar

- Bir uygulamadan `_router.S`'e uzanmak: sonraki sürümdeki yeniden adlandırma kodu kırar; o sinyallere yazmak koruyucuları,
  geçmişi ve kaydırma yönetimini atlar.
