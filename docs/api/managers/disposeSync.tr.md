`disposeSync()` bu sekmedeki çevrimdışı yazma kuyruğunu durdurur: yeniden deneme zamanlayıcısı iptal edilir, "tekrar
çevrimiçi" ve durum izleyicileri kaldırılır, çalışmakta olan gönderim döngüsü beklediği istekten sonra durur. Kuyruk
kayıtlı kalır, hiçbir şey kaybolmaz.

## Ne zaman kullanılır

- Testlerde, vakalar arasında zamanlayıcı ve izleyicileri durdurmak için.
- Kullanıcı çıkış yapınca ve bu sekmeden onun adına artık bir şey gönderilmemesi gerekince. Kuyruktaki yazmalar da
  atılacaksa önce `sync().clear()` çağırın; yoksa kayıtlı kuyruğu sonraki oturum gönderir.
- `retry`, `timeout` ya da `net` değiştirmek için `configureSync(...)` kullanın; o sizin için kapatır.

## Nasıl çalışır

`sync()` kuyruk yöneticisini döndürür (`defineManager` ile tembel oluşturulan tek örnek). `enqueue({ url, method, body })`
ile eklediğiniz yazmalar varsayılan olarak `localStorage`'da (`m.sync` anahtarı) saklanır ve `net` üzerinden sırayla,
bir `Idempotency-Key` ile gönderilir. Kapatmak örneği "canlı değil" olarak işaretler, bir sonraki denemeyi uyandıran
zamanlayıcıyı temizler, `net.online()` ve duruma tepki veren etkileri durdurur, örneği unutur ve `managers` kanalında
`sync:dispose` yayımlar.

Kuyruk depoda durduğu için sonraki `sync()` çağrısı onu yükleyen yeni bir örnek oluşturur ve uygulama çevrimiçiyse hemen
göndermeye başlar. Zaten başarısız olmuş öğeler (4xx yanıtı ya da çok fazla deneme) başarısız olarak işaretli kalır.

## Dönüş değeri

`void`.

## Örnek

```ts
import { sync, disposeSync } from "march/managers";

sync().enqueue({ url: "/api/notes", method: "POST", body: { text: "Buy milk" } });

export function signOut(): void {
  sync().clear(); // forget what has not been sent (decide this on purpose)
  disposeSync(); // and stop the timers and watchers
}
```

## Sık yapılan hatalar

- Kapatmanın kuyruğu sileceğini beklemek. Silmez; sonraki `sync()` çağrısı kalanı gönderir.
- Aynı kapatma kodunda `disposeSync()` sonrasında yine `sync()` çağırmak; bu yöneticiyi yeniden başlatır.
