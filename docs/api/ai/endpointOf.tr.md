`endpointOf(base)`, bir API adresine anahtar gönderilmeden önce o adresi denetler. Tek bir soruyu yanıtlar: "burası bir
API anahtarının güvenle gidebileceği bir yer mi?" Temizlenmiş adresi origin'iyle birlikte döndürür, adres kabul
edilmezse `null` verir. `customProvider`, `registerProvider` ve `aiKeys.addProvider` bunu kullanır; kaydetmeden önce bir
form alanını doğrulamak için siz de çağırabilirsiniz.

## Ne zaman kullanılır

- Ayarlarınızdaki "özel uç nokta" metin alanı: **endpointOf** ile doğrulayın, `null` gelirse hata gösterin.
- Kullanıcının yazdığı adres için `connect-src` origin'ini bulmak: sonuçtan `.origin` alın.

## Nasıl çalışır

Metin kırpılır ve URL olarak ayrıştırılır. Yalnız şu durumda kabul edilir:

- protokol `https:` ya da (kendi bilgisayarınız olan) `localhost`, `127.0.0.1`, `[::1]` sunucusunda `http:` ise ve
- kullanıcı adı, parola, sorgu dizesi ya da hash yoksa.

Başarılıysa `{ base, origin, local }` döner: `base` sondaki eğik çizgiler atılmış adres, `origin` CSP'nin
istediği değer (`https://host[:port]`), `local` localhost durumunda true. Geri kalan her şey, URL bile olmayan metin
dahil, `null` döndürür. Asla hata fırlatmaz.

## Örnek

```ts
import { endpointOf } from "march/ai";

endpointOf("https://llm.acme.example/v1/");  // { base: "https://llm.acme.example/v1", origin: "https://llm.acme.example", local: false }
endpointOf("http://localhost:11434/v1");     // { base: "http://localhost:11434/v1", origin: "http://localhost:11434", local: true }
endpointOf("http://llm.acme.example/v1");    // null: plain http on a real host
endpointOf("https://llm.acme.example/v1?key=abc"); // null: a key in the URL
```

## Sık yapılan hatalar

- `null` olmayan sonucu "sunucuya ulaşılabilir" diye okumak: yalnız metni doğrular.
- Göreli yol (`"/v1"`) vermek: URL değildir, sonuç `null` olur.
