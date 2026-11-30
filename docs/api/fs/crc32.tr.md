`crc32(bytes)`, bir bayt dizisinin CRC-32 sağlama toplamını hesaplar: veri değişince değişen 32 bitlik bir sayı. Zip
dosyalarının her girdi için sakladığı sağlama toplamıdır; `march/fs` bunu `toZip` (yazarken) ve `zipFs` (okurken)
içinde kullanır.

## Ne zaman kullanılır

- Zip verisini kendiniz yazıyor ya da okuyorsanız ve girdi sağlama toplamı gerekiyorsa.
- "Bu baytlar değişti ya da bozuldu mu" sorusunun hızlı ve ucuz bir denetimi için.
- Güvenlik ya da kimlik için değil: CRC-32 kısadır ve kasten çakıştırması kolaydır. İçerik özeti için
  `crypto.subtle.digest("SHA-256", …)`, dosya sisteminde "dosya değişti mi" için `etag` kullanın.

## Nasıl çalışır

Standart CRC-32'dir (IEEE polinomu `0xEDB88320`, başlangıç değeri ve son tersleme dahil); `zip`, `gzip` ve PNG'nin
kullandığı değerin aynısıdır. 256 girdili bir tablo bir kez kurulur, sonra her bayt çalışan değeri günceller. Sonuç
işaretsiz 32 bit tam sayıdır (`0` ile `4294967295`), işaretli değil. `Uint8Array` yalnızca okunur.

## Parametreler

- `d` — baytlar. Metni önce bayta çevirin (`new TextEncoder().encode(text)`).

`number` döner.

## Örnek

```ts
import { crc32 } from "march/fs";

const bytes = new TextEncoder().encode("123456789");
crc32(bytes).toString(16); // "cbf43926", the well-known check value of CRC-32

// compare two payloads cheaply
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && crc32(a) === crc32(b);
```

## Sık yapılan hatalar

- Metin vermek: `Uint8Array` bekler.
- Onaltılık metin beklemek: `toString(16).padStart(8, "0")` ile kendiniz biçimlendirin.
- Bilinmeyen veriyi tekilleştirmek için özet gibi kullanmak: CRC'lerin eşit olması içeriğin eşit olduğunu kanıtlamaz.
