`url(value, options?)` bir metnin kullanılabilir bir web adresi olup olmadığını söyler: `http` ya da `https` ve gerçek
görünen bir ana makine. `true` ya da `false` döndürür; hiçbir şey yüklemez.

## Ne zaman kullanılır

- Bağlantıyı kendi kodunda denetlemek (profil formu, içe aktarma, bir `href`'e koymadan önce): **url**.
- Boşlukları dışarıda tutan ve ileti gösteren alan: `march/mask/presets`'teki `webUrl()` maskesi; bu işlevi kullanır.
- Adresin parçalarını okumak: `new URL(text)`; bu işlev yalnızca evet ya da hayır der.

## Parametreler ve dönüş değeri

`value` metne çevrilir, kırpılır ve `new URL`'ye verilir. O hata atarsa sonuç `false`'tur; şema olmadığında
(`example.com`) ya da metin adres değilse olur. Şema `http:` ya da `https:` olmalıdır; `{ https: true }` ile yalnızca
`https:`; yani `javascript:` ve `ftp:` bağlantıları asla geçmez. Ana makine `localhost`, IPv4 görünümlü
(`192.168.0.5`) ya da nokta ve en az iki harfle bitmelidir (`example.com`, `shop.example.co.uk`, `bücher.de`).
`http://intranet` gibi noktasız ana makineler geçmez. Yol, sorgu, parça, port ve kimlik bilgileri denetimi etkilemez.

İşlev biçimi denetler; ulaşılabilirliği ya da güvenliği değil: geçen bağlantı herhangi bir siteyi gösterebilir.

## Örnek

```ts
import { url } from "march/mask/validators";

url("https://marchjs.com/docs");                   // true
url("http://localhost:3000");                      // true
url("http://example.com", { https: true });        // false: http refused
url("example.com");                                // false: no scheme
url("javascript:alert(1)");                        // false: wrong scheme
```

## Sık yapılan hatalar

- `true`'yu güvenlik garantisi saymak; geçerli biçim yine de izlemek istemediğin bir bağlantı olabilir.
- Kullanıcının metnine `https://`'yi bir yerde ekleyip başka yerde eklememek; nerede eklendiğine karar ver.
