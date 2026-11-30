`tKey(strings)`, etiketli şablonun sabit parçalarını March'ın çeviri tablosunda aradığı ileti anahtarına çevirir.
``t`Hello ${name}` `` yazdığında şablonun metin parçaları `["Hello ", ""]` olur; `tKey` bunları numaralı boşluklarla
birleştirir ve `"Hello {0}"` döndürür. Çeviri dosyanın içermesi gereken anahtar budur. Derleyicinin ve testlerin
kullandığı küçük bir yardımcıdır; uygulama kodunda nadiren gerekir.

## Ne zaman kullanılır

- Kaynaktan ileti çıkaran bir betik (katalog üreticisi) yazarken: her şablonun anahtarını hesaplamak için.
- Bir çeviri dosyasında şablonun isteyeceği anahtarın bulunduğunu doğrulayan test için.
- Sıradan kodda çağırmazsın: ``t`…` `` yaz, anahtarı (`"Hello {0}"`) iletilerine koy.
- `"cart.items"` gibi anahtarlar kullanıyorsan `t("cart.items", { n })` çağır; şablon yok, `tKey` yok.

## Nasıl çalışır

Fonksiyon metin parçaları dizisini indirger: her parçayı ekler, sonuncusu dışında her parçadan sonra `{i}` ekler (`i`
parçanın sırası). Değerler işe karışmaz; anahtar değer ne olursa olsun aynıdır. `t` etiketli şablon aldığında aynı kuralı
kullanır (değerler `0`, `1`… adlarıyla gelir; bu yüzden çeviri sırayı değiştirebilir: `"{1} bought {0}"`).

## Parametreler

- `strings` — şablonun sabit metin parçaları (`TemplateStringsArray` ya da herhangi bir `readonly string[]`).

## Dönüş değeri

Anahtar metni.

## Örnek

```ts
import { tKey, messages, t } from "march/i18n";

tKey(["Hello ", ""]);              // "Hello {0}"
tKey(["", " bought ", " apples"]); // "{0} bought {1} apples"

// the translation may reorder the values
messages("tr", { "{0} bought {1} apples": "{0}, {1} elma aldı" });

const who = "Ada", n = 3;
t`${who} bought ${n} apples`;      // looked up under "{0} bought {1} apples"
```

## Sık yapılan hatalar

- Değerlerin anahtara girdiğini sanmak: yalnızca numaralı boşluklar girer; ``t`Hi ${a}` `` ile ``t`Hi ${b}` `` aynı
  anahtarı paylaşır.
- Şablonun cümlesini değiştirip kataloğu unutmak: anahtar metnin her karakteriyle birlikte değişir.
