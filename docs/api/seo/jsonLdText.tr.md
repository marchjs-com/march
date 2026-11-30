`jsonLdText()` bir JSON-LD nesnesini, `<script type="application/ld+json">` içine girecek metne, script öğesinden
kaçamayacak biçimde çevirir. JSON-LD, arama motorlarının okuduğu yapılandırılmış veridir (ürünler, makaleler, ekmek
kırıntısı); sen nesneyi kurarsın, March bu işlevle yazar.

## Ne zaman kullanılır

- Uygulamada nesneleri verirsin (`jsonLd: ld.product({ … })`) ve March bunu `resolveHead` içinde senin yerine çağırır.
- Yalnızca JSON-LD `<script>`'ini elle yazarken (sunucu şablonu, kendi head yazıcın) kendin çağır.

## Nasıl çalışır

`JSON.stringify` ve ardından bir HTML script'i içinde tehlikeli karakterlerin kaçışlanmasıdır: `<` → `<`,
`>` → `>`, `&` → `&`, satır ayırıcılar U+2028 / U+2029 → ` ` / ` `. JSON'da bu kaçışlar tam olarak
aynı karakterleri ifade eder, yani ayrıştırıcılar aynı veriyi okur; ama HTML ayrıştırıcısı bir metin değerinin içinde
`</script>` ya da `<!--` görmez. Değer kullanıcıdan geldiğinde (adında `</script><script>alert(1)` olan bir ürün) bu
önemlidir.

## Parametreler

- `data` — bir `JsonLd` nesnesi (kayıt) ya da bunların dizisi.

## Dönüş değeri

JSON metni.

## Örnek

```ts
import { jsonLdText, ld } from "march/seo";

const data = ld.article({ headline: "Why </script> breaks pages", author: "Ada" });
const body = jsonLdText(data);
const html = `<script type="application/ld+json">${body}</script>`;
// body contains </script>, so the element cannot be closed early
```

## Sık yapılan hatalar

- Script gövdesi için düz `JSON.stringify` kullanmak: değer içindeki `</script>` öğeyi bitirir ve işaretleme enjekte
  eder.
- Sonucu bir HTML kaçışlayıcıyla yeniden kaçışlamak: script gövdesi nitelik değil ham metindir; `\u` kaçışları zaten
  yeterlidir.
