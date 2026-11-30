`replay(kayıt, seçenekler?)`, istekleri ağ yerine kaydedilmiş bir kayıttan yanıtlayan bir ara katmandır (middleware).
Kaydı bir kez `record()` ile gerçek sunucudan doldurur, JSON olarak saklar, testlerde, demolarda ya da çevrimdışı
geliştirmede geri oynatırsın. Aynı istek her seferinde aynı yanıtı alır; sunucu da, kararsızlık da yoktur.

## Ne zaman kullanılır

- `net` ya da bir `Api` sınıfını çağıran kodun deterministik testleri: elle işleyici yazmak yerine kaydı oynat.
- Gerçekçi veri isteyen çevrimdışı demolar ve ekran görüntüleri.
- Gönderdikçe değişen sahte sunucu (oluştur, düzenle, sil): bunun yerine `march/net/mock`'taki **mock** ve **crud**'ı
  kullan. Kayıt sabit bir anlık görüntüdür; yazınca değişmez.

## Nasıl çalışır

Kayıt düz bir nesnedir: `{ [istekAnahtarı]: { status, headers, data } }`. Anahtar, isteğin `key` değeridir; varsayılan
olarak yöntem + adres + sorgudur (örneğin `GET /api/users?page=2`). Aynı çağrı başka bir sorguyla başka bir kayıttır.
`replay` her istekte anahtarı arar:

- Bulunursa yanıtı kurar (`from: "replay"`, `ok` = `status < 400`) ve zincirin geri kalanını **çağırmaz**; dışarı hiçbir
  şey çıkmaz. Kayıtlı durum 400 ve üzeriyse, gerçek bir hatalı yanıt gibi o `status` ile bir `AppError` fırlatır; kayıtlı
  gövde `error.context.body` içindedir.
- Bulunamazsa istek sıradaki ara katmana ve ağa gider; `strict: true` ile `notFound` türünde bir `AppError` ile
  ("Not recorded: GET /…") başarısız olur. Testlerde `strict` kullan ki unutulan bir çağrı sessiz kalmasın.

## Parametreler

- `from` — kayıt nesnesi (`Recording` türü); çoğunlukla kaydedilmiş dosyanın `JSON.parse` sonucu.
- `options.strict` — varsayılan `false`. `true` olursa kayıtta olmayan istekler ağa gitmez, hata verir.

## Dönüş değeri

`replay` adlı bir `Middleware`. `net.use(...)` ile, tek istek için `use: [...]` ile ekle. Yanıtı yine görmesi gereken ara
katmanların (`log`, `timing`) önüne koy.

## Örnek

```ts
import { Net, HttpTransport, record, replay, type Recording } from "march/net";

// 1) bir kez, gerçek sunucuya karşı: yanıtları topla
const tape: Recording = {};
const live = new Net().transport(new HttpTransport()).use(record(tape));
await live.get("/api/users", { category: "users" });
const saved = JSON.stringify(tape);            // bunu fixtures/users.json dosyasına yaz

// 2) testte: yanıtı dosyadan ver, kayıtta olmayan her şeyde hata ver
const test = new Net().use(replay(JSON.parse(saved) as Recording, { strict: true }));
const users = await test.get("/api/users", { category: "users" });   // ağ yok
```

## Sık yapılan hatalar

- Sorgusu değişen isteğin eşleşeceğini sanmak: `?page=2` ve `?page=3` ayrı anahtarlardır; ikisini de kaydet.
- Kaydı bir adres ya da sorgu biçimiyle alıp başkasıyla oynatmak: anahtar isteğin gönderilmeden önceki hâlinden
  üretilir, ikisi birebir aynı olmalıdır.
- Testte `strict` kullanmamak: kayıtta olmayan istek sessizce gerçek ağa gider.
