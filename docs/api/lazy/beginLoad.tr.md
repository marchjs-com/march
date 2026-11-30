`beginLoad`, March'a "bir yükleme şimdi başladı" der ve "bitti" demek için kullanacağın fonksiyonu geri verir. March'ın
yükleme izlemesinin düşük seviyeli yarısıdır: March'ın kendi yüklediği her şey (sayfa parçaları, `lazy()` parçaları,
`march/net` istekleri, `march/ai` çağrıları) bu yolla duyurulur; sen de March'ın göremediği yüklemeleri (WebSocket el
sıkışması, dosya okuma, elle yazdığın bir `fetch`) duyurmak için `beginLoad` kullanırsın. Duyuru, `onLoad` üzerinden
genel meşgul göstergelerini (üstte ilerleme çubuğu, "yükleniyor…" rozeti) çalıştırır.

## Ne zaman kullanılır

- Başı ve sonu farklı yerlerde olan yükleme (ilerleme geri çağrılı yükleme, sonra yanıt veren worker): **beginLoad**.
- Tek bir promise olan yükleme: **trackLoad**; `beginLoad`'u senin yerine çağırır ve promise'e göre bitirir.
- Çalışan yükleme sayısını okumak: **loadsActive**. Başlangıç ve bitişleri dinlemek: **onLoad**.

## Nasıl çalışır

`beginLoad` bir kimlik (id) üretir, çalışan sayacını artırır (yükleme `background` değilse) ve her `onLoad`
dinleyicisine `"start"` olayını gönderir. Dönen fonksiyon eşleşen `"end"` olayını `ok`, (başarısızsa) `error` ve geçen
süre `ms` ile gönderir. Yalnızca bir kez işe yarar; sonraki çağrılar yok sayılır, bu yüzden hem `then` hem `finally`
içinden çağırmak güvenlidir. Aynı olaylar `window` üzerinde `march:load` olarak da yayımlanır.

## Parametreler

- `kind` — neyin yüklendiği: `"route"`, `"part"`, `"net"`, `"fetch"`, `"ai"`, `"file"` ya da kendi dizgen. Varsayılan
  `"fetch"`.
- `key` — ne yüklendiği: URL, modül anahtarı ya da bir ad. Varsayılan `""`.
- `background` — kullanıcının istemediği yüklemeler için `true` (sürüm yoklaması, önceden getirme). Olay gönderirler ama
  `active` / `loadsActive()` sayısına girmezler; meşgul göstergeleri onları atlayabilir. Varsayılan `false`.

## Dönüş değeri

`(ok?: boolean, error?: unknown) => void` fonksiyonu. Başarıda `end()` ya da `end(true)`, hatada `end(false, error)`
çağır.

## Örnek

```ts
import { beginLoad } from "march/lazy";

function upload(file: File, send: (f: File, onDone: (err?: Error) => void) => void) {
  // announce the upload so the global progress bar reacts to it
  const end = beginLoad({ kind: "file", key: file.name });
  send(file, (err) => (err ? end(false, err) : end(true)));
}
```

## Sık yapılan hatalar

- Hata yolunda dönen fonksiyonu çağırmayı unutmak: sayaç sıfırın üstünde kalır ve meşgul göstergesi hiç kapanmaz.
  Çağrıyı `finally` içine koy ya da bir promise'e bağla (`trackLoad`).
- Kullanıcının gördüğü işi `background` işaretlemek: ilerleme göstergelerinde görünmez.
