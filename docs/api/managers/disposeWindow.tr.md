`disposeWindow()` bu sekmeyi açık sekmeler grubundan çıkarır: diğer sekmelere veda eder, yayın kanalını kapatır, kalp
atışını durdurur ve görünürlük ile odak dinleyicilerini kaldırır. Diğer sekmeler `count()` ve `leader()` değerlerini
hemen günceller.

## Ne zaman kullanılır

- Testlerde, kanallar ve interval'ler vakalar arasında açık kalmasın diye.
- Sekmeleri eşgüdümleyen uygulama parçası bilerek kapatılırken, örneğin çıkıştan sonra.
- Kanal adını, kalp atışı aralığını ya da ttl'i değiştirmek için `configureWindow(...)` kullanın; o sizin için kapatır.

## Nasıl çalışır

`appWindow()` rastgele bir kimliği ve bir `BroadcastChannel`'ı olan bir sekme nesnesi oluşturur; her `heartbeat` ms'de
"buradayım" mesajı yollar ve `ttl`'den uzun süre sessiz kalan sekmeleri listeden düşürür. En eski sekme `leader()`'dır.
Yönetici `defineManager` ile tembel oluşturulan tek örnektir. Kapatmak interval'i durdurur, bir `bye` mesajı yollar
(diğerleri ttl dolmasını beklemesin), kanalı kapatır, `visibilitychange`, `focus`, `blur` ve `pagehide` dinleyicilerini
kaldırır, `on()` ile kaydedilen işleyicileri temizler, örneği unutur ve `managers` kanalında `window:dispose` yayımlar.

Sonraki `appWindow()` çağrısı yeni bir sekme kimliği (yeni `id` ve yeni `since`) oluşturur; yani sekme en eski değil en
yeni olarak başlar. Bu sekme lider idiyse başka bir sekme devralır; yeni kimlik rolü geri almaz.

## Dönüş değeri

`void`.

## Örnek

```ts
import { appWindow, disposeWindow } from "march/managers";

const tabs = appWindow();
tabs.on("cart", (data) => console.log("another tab changed the cart", data));

export function shutDown(): void {
  disposeWindow(); // the other tabs see count() drop and may pick a new leader
}
```

## Sık yapılan hatalar

- Kapatmadan sonra aynı sekme kimliğini beklemek: yeni örnek yeni bir rastgele `id` alır.
- Veda etmek için `beforeunload`'da çağırmak: yönetici zaten `pagehide`'da `bye` gönderir.
