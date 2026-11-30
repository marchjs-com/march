`configureNotifications`, bildirim yöneticisinin bir mesajı nasıl göstereceğini belirler: sayfa dışında bir sistem
bildirimi olarak mı, uygulama içi bir toast olarak mı ve kaç eski mesajı tutacağı. Yönetici (`notifications()`) tek bir
`notify()` çağrısı verir. Duruma göre mesaj bir tarayıcı bildirimi (sekme gizliyse ve kişi izin verdiyse) ya da uygulama
içinde bir toast olur; her durumda okunmamış sayacı olan küçük bir gelen kutusuna kaydedilir.

## Ne zaman kullanılır

- Sekme açıkken bile sistem bildirimi istiyorsanız (`native: "always"`) ya da hiç istemiyorsanız (`native: "never"`).
- Kendi snackbar ya da toast bileşeniniz varsa: `toast` olarak verin.
- Geçmiş uzunluğunu değiştirmek için (`keep`).
- Tek bir mesaj için yolu `notify({ via: "native" | "toast" })` ile geçersiz kılabilirsiniz; yapılandırma gerekmez.

## Nasıl çalışır

`configureNotifications(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır (açık sistem bildirimleri
kapanır, gelen kutusu kaybolur); sonraki `notifications()` çağrısı yenisini başlatır. Her `notify()` için:

1. Sistem bildirimine izin varsa (izin verilmiş ve `native` `"always"`, ya da `"hidden"` iken sekme gizli) gösterilir
   ve kaydın `via` değeri `"native"` olur.
2. Yoksa `toast` tanımlıysa o çağrılır ve `via` `"toast"` olur.
3. İkisi de çalışmazsa `via` `"none"` olur. Kayıt yine gelen kutusuna girer.

Tarayıcı izninin kendisi bir tıklamadan `notifications().request()` ile istenir.

## Parametreler

- `config.native` — `"hidden"` (varsayılan): sistem bildirimi yalnız sekme görünür değilken. `"always"`: izin verildiği
  her durumda. `"never"`: yalnız toast.
- `config.toast` — `(n) => void` ya da `null`. Varsayılan: March toast'ı; `onClick` verilmişse eylem düğmesiyle.
  `null`: yalnız sistem bildirimi; sistem bildirimi gösterilemeyen mesajlar ekranda hiç görünmez.
- `config.keep` — gelen kutusunda tutulan mesaj sayısı, en yeni başta. Varsayılan `50`.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureNotifications, notifications } from "march/managers";

configureNotifications({
  native: "always",
  keep: 100,
  toast: (n) => mySnackbar.show(n.title, n.body),
});

// From a click: ask once, then notify
await notifications().request();
notifications().notify({ title: "Upload finished", body: "report.pdf", onClick: () => openFile("report.pdf") });
```

## Sık yapılan hatalar

- `request()`'i sayfa yüklenirken çağırmak: tarayıcılar kullanıcı eylemi olmayan istemleri yok sayar.
- `toast: null` verip sekme açıkken görünür mesaj beklemek.
