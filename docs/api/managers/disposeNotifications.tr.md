`disposeNotifications()` bildirim yöneticisini kapatır. Bu yönetici bir mesajı ya sistem bildirimi (sekme gizliyken ve
kullanıcı izin verdiyse) ya da uygulama içi toast olarak gönderir ve okunmamış sayacı olan bir gelen kutusu tutar.
`disposeNotifications()` ekranda kalan sistem bildirimlerini kapatır, örneği ve gelen kutusunu unutur. Bir şey döndürmez.

## Ne zaman kullanılır

- Çıkış yaparken: önceki kullanıcının mesajları sonraki kullanıcının kutusunda görünmemeli.
- Taklit edilmiş `Notification` sınıfıyla test temizliği.
- `native`, `toast` ya da `keep` değiştirmek: **configureNotifications** senin yerine dispose eder.

## Nasıl çalışır

Bu yöneticinin açtığı ve hâlâ açık olan her sistem bildiriminin `close()`'unu çağırır, içerideki kümeyi temizler. Kullanıcının
verdiği tarayıcı iznine dokunmaz. Gelen kutusu (`inbox()`, `unread()`) örneğin içinde yaşar ve kaybolur. Gösterilmiş toastlar
toast sisteminindir, burada kaldırılmaz. Kapatılan bildirimlerin tıklama işleyicileri artık çalışmaz. Sonraki
`notifications()` çağrısı boş gelen kutulu ve kimlikleri yeniden 1'den başlayan yeni yönetici kurar.

## Örnek

```ts
import { notifications, disposeNotifications } from "march/managers";

notifications().notify({ title: "Upload finished", body: "report.pdf" });
console.log(notifications().unread());   // 1

async function signOut() {
  await api.post("/logout");
  disposeNotifications();                // system notifications closed, inbox forgotten
}
```

## Sık yapılan hatalar

- Mesajları okundu işaretlemek için kullanmak: `markRead()` çağır; dispose onları tamamen unutur.
- Bildirim kimliğini dispose boyunca saklamak: kimlikler yeniden başlar, eski kimlik yeni bir mesajı gösterebilir.
