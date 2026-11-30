`encodeDraft(draft)` bir tema taslağını kayıpsız tek bir metne çevirir: taslağın JSON'u, UTF-8 baytları olarak
base64url ile yazılır (harf, rakam, `-`, `_`; `=` dolgusu yok). Metin sorgu dizisinde kaçışsız durabilir; bir temanın
paylaşım bağlantısında taşınması ve `draftCss`'in taslağı stil dosyasının içinde saklaması bu sayede olur.

## Ne zaman kullanılır

- Temayı bir URL'ye, QR koda ya da veritabanı alanına tek parça olarak koymak: **encodeDraft**.
- Editöre giden tam bir bağlantı: **shareUrl(draft)** (`encodeDraft`'ı çağırır ve `?theme=` ekler).
- Okunabilir bir dosya: **draftJson** (girintili JSON) ya da **draftCode** (bir `defineTheme` modülü).

## Nasıl çalışır

Sıkıştırma da şifreleme de yoktur. Kod JSON'dan yaklaşık üçte bir uzundur ve tam bir taslak birkaç kilobayttır; yani
paylaşım bağlantısı uzundur (tarayıcılar ve sohbet uygulamaları taşır, bazı servisler çok uzun URL'leri keser).
Bağlantıya sahip olan temayı okuyabilir; zaten amaç bu: hiçbir şey yüklenmez, tema bağlantının içindedir. Tersi olan
`decodeDraft` okuduğunu normalleştirir, bu yüzden eski sürümde üretilmiş bir kod da açılır.

## Parametreler

- `draft` — bir `ThemeDraft`.

## Dönüş değeri

Kod, bir metin.

## Örnek

```ts
import { encodeDraft, decodeDraft, draftFromColor } from "march/components/composite/theme-editor";

const draft = draftFromColor("#0e7490", "Ocean");
const code = encodeDraft(draft);
const url = `https://app.example.com/settings?theme=${code}`; // safe without encodeURIComponent
console.log(decodeDraft(code)?.id); // "ocean"
```

## Sık yapılan hatalar

- Kodu bir sır gibi görmek: yalnız kodlanmıştır.
- Aynı temaları kodları karşılaştırarak bulmaya çalışmak: anahtar sırası ve isteğe bağlı alanlar farklı olabilir; bunun yerine normalleştirilmiş taslakların `draftJson` çıktısını karşılaştır.
