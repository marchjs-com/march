`fontUrl(source, request)`, bir web yazı tipini sayfaya getiren stil sayfasının adresini, Google Fonts'un `/css2`
biçiminde üretir. Hiçbir şey getirmez; yalnızca dizeyi döndürür. `loadFont()` ve FontPicker bunu senin için çağırır;
adresi kendi `<link>`'ine koymak (sunucuda çizilen sayfalar, bir preload) ya da yazı tipi kaynağına ne istenecek görmek
istediğinde doğrudan kullan.

## Ne zaman kullanılır

- `<link rel="stylesheet">`'i kendin üretiyorsun (örneğin sunucuda) ve doğru adrese ihtiyacın var.
- Yazı tipi hizmetinin bir proxy'sini ya da aynasını yazdın ve alacağı URL'leri denetlemek istiyorsun.
- Bir yazı tipini tarayıcıda çalıştırmak için **loadFont()** çağır; o bu adresi kurar ve stil sayfasını ekler.

## Nasıl çalışır

`source` temel adresi belirler. `"google"` (ya da `undefined`) `https://fonts.googleapis.com` demektir; başka her dize
senin sunucundur ve aynı `/css2?family=...` isteklerine yanıt vermelidir (sondaki eğik çizgi silinir, yani `"/fonts/"` ile
`"/fonts"` aynıdır); `false` "hiç yükleme" demektir ve `null` döner; bir işlev isteği alır ve tam adresi kendisi döndürür
(`null` ya da `undefined` `null` olur).

Dize türündeki kaynaklarda istek aile, kalınlıklar ve gösterim kipi olarak yazılır. Kalınlıklar sıralanır ve tekrarlar
silinir. Yalnızca dik kalınlıklarla `wght@400;700` ister; italik varsa `ital,wght@0,400;0,700;1,400` çiftli biçimine
geçer. Hiç kalınlık yoksa 400 ister. Aile adı URL kodlanır, boşluklar `+` olur. Her adres `display=swap` ile biter;
böylece metin yedek yazı tipiyle görünür ve yazı tipi gelince değişir. `text` verilirse o metnin benzersiz harfleri
sıralanıp `&text=...` olarak eklenir: hizmet yalnızca o glifleri içeren minik bir dosya gönderir; FontPicker ad
önizlemelerinde bunu kullanır.

## Parametreler

- `source` - bir FontSource: `"google"`, bir adres, bir işlev, `false` ya da `undefined`.
- `request` - `{ family, weights, italics?, text? }`.

## Dönüş değeri

Stil sayfası adresi bir dize olarak; yüklenecek bir şey yoksa `null`.

## Örnek

```ts
import { fontUrl } from "march/ui";

fontUrl("google", { family: "Open Sans", weights: [400, 700] });
// https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;700&display=swap

fontUrl("/fonts", { family: "Inter", weights: [400], italics: [400], text: "Aa" });
// /fonts/css2?family=Inter:ital,wght@0,400;1,400&display=swap&text=Aa

fontUrl(false, { family: "Inter", weights: [400] }); // null
```

## Sık yapılan hatalar

- Ailenin var olduğunu denetlemesini beklemek: yanlış ad, geçerli görünen ama getirilince başarısız olan bir adres verir.
- Sistem yazı tipi vermek: onun için yüklenecek bir şey yoktur; `loadFont()` sistem yazı tiplerini buraya gelmeden atlar.
