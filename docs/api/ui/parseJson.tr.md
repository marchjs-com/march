`parseJson(text)`, bir JSON dizesini `JSON.parse` gibi ayrıştırır ama asla hata fırlatmaz: `{ value }` ya da
`{ error, line, column }` olan bir nesne döndürür. Hata iletisi temizlenir ve hatanın yeri satır ve sütun numarası olarak
verilir; böylece kişiye tarayıcıya özgü bir istisna metni yerine "satır 3, sütun 5" gösterebilirsin. JsonEditor canlı hata
iletisi için onu kullanır.

## Ne zaman kullanılır

- Bir kişinin yazdığı ya da yapıştırdığı JSON'u doğruluyorsun (bir yapılandırma kutusu, bir içe aktarma penceresi) ve yeri
  belli, dostça bir ileti istiyorsun.
- try / catch yerine bir sonuç nesnesi istiyorsun.
- Yalnızca değere ihtiyacın var ve metne güveniyorsun (kendi API'nin yanıtı): `JSON.parse` ya da `response.json()` kullan.
- Bunların hepsi yerleşik bir alan istiyorsan **JsonEditor** kullan.

## Nasıl çalışır

`JSON.parse(text)` çağırır. Başarıda `{ value }` döner; `value` `null`, `false` ya da `0` dâhil herhangi bir JSON değeri
olabilir; doğruluk değerine değil `error`'a (ya da `"value" in result`'a) bak. Başarısızlıkta, tarayıcılar arasında farklı
olan istisna iletisini okur ve konumu çıkarır:

- İletide "line N column M" varsa (bazı tarayıcılar) bu sayılar kullanılır.
- Yoksa ve "position P" varsa, satır ve sütun o ofsetten önceki metinden hesaplanır (satır, öncesindeki satır sonu sayısı
  artı bir; sütun, son satır sonundan beri karakter sayısı artı bir).
- Tarayıcı konum vermiyorsa hata metnin sonuna konur.

Dönen `error`, motorun kendi gürültüsü temizlenmiş iletidir (başta "JSON.parse: ", sonda "in JSON at position N" ve
"(line N column M)"); böylece metin her yerde aynı okunur. İşlev saf ve eşzamanlıdır. Boş ya da yalnızca boşluktan oluşan
metin geçerli JSON değildir, bu yüzden hata verir; JsonEditor boş metni buraya gelmeden `null` sayar.

## Parametreler

- `text` - JSON metni.

## Dönüş değeri

Başarıda `{ value }`; başarısızlıkta `{ error, line, column }` (satır ve sütun 1'den başlayan sayılardır; bilinmeyen durum için
tipte `null` da vardır).

## Örnek

```ts
import { parseJson } from "march/ui";

const result = parseJson('{\n  "name": "March",\n  "tags": [1, 2,]\n}');

if ("error" in result) {
  // e.g. "Unexpected token ] ... at line 3, column 18"
  console.log(`Line ${result.line}, column ${result.column}: ${result.error}`);
} else {
  console.log(result.value);
}
```

## Sık yapılan hatalar

- `if (result.value)` ile denemek: geçerli bir `false`, `0`, `""` ya da `null` başarısızlık gibi görünür. `error`'ı sına.
- `error`'ı kendi hesapladığın bir satır numarasıyla göstermek: döndürülen `line` ve `column`'u kullan; onlar her
  tarayıcının biçimine göre zaten düzeltilmiştir.
- JSON5 ya da yorumlar için kullanmak: yalnızca katı JSON geçer.
