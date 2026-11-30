`fromOpenApi(doc)`, bir OpenAPI 3 belgesini (bir REST API'sinin makine tarafından okunabilir tarifi; çoğunlukla bir
`openapi.json` dosyası) mock işleyicilerine çevirir: belgedeki her işlem için bir rota. Her uç için işleyici yazmadan,
API sözleşmesinden çalışan sahte bir arka uç elde edersin.

## Ne zaman kullanılır

- Arka uç ekibi bir OpenAPI dosyası yayımladı ve ön yüzün bugünden onunla çalışmasını istiyorsun.
- Mock'un sözleşmeyi izlemesini, API değişince mock'un da değişmesini istiyorsun.
- Elle yazılmış davranış (durumlu listeler, özel hatalar): işleyici ya da `crud()` yaz ve bunlardan sonra birleştir;
  sonrakiler kazanır. Belge verdiğinde `net.mock(doc)` ve `mock(net, doc)` `fromOpenApi`'yi senin yerine çağırır.

## Nasıl çalışır

`doc.paths` altındaki her işlem için, yani adı bir HTTP yöntemi olan (`get`, `post`, `put`, `patch`, `delete`, `head`,
`options`, `trace`) her yol girdisi için; yol öğesinin öteki anahtarları (`parameters`, `summary`, `servers`...) işlem
değildir ve işleyici üretmez:

1. Rota anahtarı `"YÖNTEM /yol"` olur; `{id}`, `:id` diye yazılır. `servers[0].url`'nin **yol kısmı** önek olarak alınır
   (sunucu adı atılır): `https://api.x.com/v1` sunucusu `/users`'ı `/v1/users` yapar.
2. Durumu `2` ile başlayan ilk yanıt başarı yanıtıdır (yoksa 200).
3. Gövde sırayla şudur: `application/json` içeriğinin `example`'ı; yoksa `schema`'dan `sample()` ile üretilen veri
   (`$ref`, `oneOf` / `anyOf` / `allOf`, `enum`, `default`, `format`, dizi ve nesne şekillerini izler, tohumlu sahte veri
   kullanır). Yalnızca `application/json` içeriği okunur.
4. İşleyici bu durum ve gövdeyle yanıt verir.

Yanıtlar istek gövdesine ya da önceki isteklere bağlı değildir: bir POST, sonraki GET'in döndürdüğünü değiştirmez.
Varsayılan olarak yalnız başarı yanıtı üretilir. `Prefer: code=404` başlığı taşıyan istek (herhangi bir durum kodu) onun yerine
belgedeki o yanıtı, gövdesiyle, alır; böylece ekranın hata yolu sözleşmeye karşı denenebilir. İşlemin belgelemediği kod
başarı yanıtına düşer. Rastgele hatalar için `errorRate` kullan.

## Parametreler

- `doc` — çözümlenmiş OpenAPI belgesi (`paths` ve `openapi` ya da `swagger` alanı olan nesne).

## Dönüş değeri

`mock()`'a verilecek ya da diğer işleyicilere yayılacak bir `MockHandlers` nesnesi.

## Örnek

```ts
import { net } from "march/net";
import { fromOpenApi, crud } from "march/net/mock";

const doc = await fetch("/openapi.json").then((r) => r.json());

net.mock({
  ...fromOpenApi(doc),                       // every operation from the contract
  ...crud("/v1/orders", []),                 // but orders behave like a real, writable list
}, { delay: [60, 200], seed: 3 });
```

## Sık yapılan hatalar

- Durumlu davranış beklemek: üretilen yanıtlar birbirinden bağımsızdır; yazılabilir kaynaklar için `crud()` kullan.
- Sunucu adresinde yol (`/v1`) varken uygulamanın `/users` çağırması: önek eklenir; `/v1/users` çağır ya da `servers`'tan
  yolu kaldır.
- Her `oneOf` dalının görünmesini beklemek: `oneOf` / `anyOf` ilk dalı verir, `allOf` parçalarını birleştirir; belirli bir şekil için `example` ekle.
- Belgede olmayan bir kodla `Prefer: code=NNN` istemek: başarı yanıtını alırsın.
