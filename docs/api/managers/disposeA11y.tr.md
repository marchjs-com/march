`disposeA11y()` erişilebilirlik yöneticisini kapatır ve sayfadaki etkisini geri alır. Yönetici kullanıcının erişilebilirlik
tercihlerini (yazı boyutu, kontrast, altı çizili bağlantılar, metin aralığı, kalın odak halkası, azaltılmış hareket)
tutar ve `<html>`'e uygular. `disposeA11y()` bir şey döndürmez; bu uygulamayı geri alır ve örneği unutur.

## Ne zaman kullanılır

- Test temizliği: `afterEach(() => disposeA11y())`; bir testin `fontScale` ya da `data-m-a11y-*` izleri diğerine sızmasın.
- Yaşamaya devam eden bir sayfaya monte edilmiş uygulamayı kaldırırken (widget, mikro-önyüz).
- Yöneticinin seçeneklerini değiştirmek için: **configureA11y** zaten dispose eder; bunu kendin nadiren çağırırsın.
- Kullanıcının kayıtlı tercihlerini sıfırlamak için: saklanan değeri de silen `a11y.reset()` kullan.

## Nasıl çalışır

`manager.dispose()` çağrılır. Canlı örnek varsa sekmeler arası `storage` dinleyicisini kaldırır ve **varsayılan** tercihleri
uygular: `<html>`'deki `data-m-a11y-*` öznitelikleri kalkar, March değiştirmeden önceki kök yazı boyutu geri gelir,
hareket geçersiz kılması temizlenir. `localStorage`'daki kayıt (`m.a11y`) kalır; kullanıcının seçimleri `a11y` bir
sonraki kullanımda geri gelir: sonraki çağrı yeni örnek kurar, kayıtlı seçimleri okur ve yeniden uygular. Canlı örnek
yokken çağırmak hiçbir şey yapmaz.

## Örnek

```ts
import { a11y, disposeA11y } from "march/managers";

a11y.set({ fontScale: 1.25, contrast: true });   // <html> gets data-m-a11y-contrast, font-size 125%

disposeA11y();                                   // page looks default again, choices are still stored

a11y.prefs();                                    // new instance: reads the stored choices, applies them again
```

## Sık yapılan hatalar

- Kullanıcı için "erişilebilirlik ayarlarını kapatmak" amacıyla kullanmak: yalnızca bir sonraki kullanıma kadar durdurur.
  `a11y.reset()` kullan.
- Bileşenin temizliğinde çağırmak: yönetici uygulama geneldir, sayfanın diğer parçaları ona güvenir.
