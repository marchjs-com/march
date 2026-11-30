`disposeShortcutHints()` kısayol ipucu yöneticisini kapatır: "Alt'a basılı tut" rozetleri kaybolur, `?` yardım kısayolunun
bağı kalkar ve tuş dinleyicileri kaldırılır. Sonraki `shortcutHints.visible()` (ya da başka bir metot) çağrısı yeni bir
örnek başlatır.

## Ne zaman kullanılır

- Testlerde, bekleyen basılı tutma zamanlayıcısı ya da yardım bağı sonraki vakaya sızmasın diye.
- Uygulama özelliği çalışma zamanında kapattığında, örneğin kullanıcı ayarlardan "kısayolları göster"i kapatınca.
  Kapalı kalması gerekiyorsa `configureShortcutHints({ holdKey: null, helpKey: null })` ile birlikte kullanın; yoksa
  `shortcutHints`'in bir sonraki kullanımı onu yeniden başlatır.
- Yeni seçenekleri uygulamak için gerekmez: `configureShortcutHints` canlı örneği zaten kapatır.

## Nasıl çalışır

Yönetici tembel oluşturulan tek bir örnektir. Kapatmak örneğin temizliğini çalıştırır: bekleyen basılı tutma
zamanlayıcısını iptal eder, `document` üzerindeki `keydown` ve `keyup` ile pencere üzerindeki `blur` dinleyicilerini
kaldırır, `?` bağını `hotkeys`'ten siler, ardından `visible()` ve `helpOpen()` değerlerini `false` yapar. Sonra örnek
unutulur ve `managers` kanalında `shortcut-hint:dispose` yayımlanır.

Çizimi yapan `<ShortcutHints />` bileşeni durumu `shortcutHints` üzerinden okur; yönetici yeniden kullanılınca takılı
bileşen yeni örneğe bağlanır, yeniden monte edilmesi gerekmez.

## Dönüş değeri

`void`.

## Örnek

```tsx
import { shortcutHints, configureShortcutHints, disposeShortcutHints } from "march/managers";

// a settings switch: off removes the listeners, on starts the manager again with the normal options
export function setHints(on: boolean): void {
  if (on) {
    configureShortcutHints({ holdKey: "Alt", helpKey: "?" });
    shortcutHints.visible(); // first use creates the instance
  } else {
    disposeShortcutHints();
    configureShortcutHints({ holdKey: null, helpKey: null }); // stay off if something asks again
  }
}
```

## Sık yapılan hatalar

- Kapatıp kapalı kalmasını beklemek. `shortcutHints`'in her sonraki kullanımı yeniden oluşturur; tetikleyicileri kalıcı
  olarak kapatmak için `holdKey: null` ve `helpKey: null` verin.
- Kapattıktan sonra "kapalı mı?" diye `visible()` okumak. Okumak yöneticiyi yeniden başlatır.
