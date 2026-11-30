`usageOf(name, args?, options?)`, bir komutun tanımından **kullanım satırını** yazar; yardım metinlerinde gördüğün kısa
sözdizimi hatırlatması: `deploy <env> [tag] [--force] [--level=low|high]`. `Terminal` bunu `help <komut>` için, bir komut
yanlış argümanla çağrılınca ve yalnızca alt komutları gruplayan bir komut için yazdırır.

## Ne zaman kullanılır

- `ArgSpec` ve `OptionSpec` ile tanımlanmış komutlar için kendi yardım ekranını ya da hata iletini kuruyorsan.
- Bir tanımın istediğin gibi okunduğunu test ediyorsan.
- Normal bir `Terminal`'de çağırmazsın: terminal yazdırır.

## Nasıl çalışır

Komut adından, sonra her argümandan, sonra her seçenekten oluşan, boşlukla ayrılmış tek bir dize döndürür:

- **Zorunlu** argüman `<ad>`, isteğe bağlı olan `[ad]` yazılır. `rest: true` olan argüman köşeli ya da açılı ayracın içinde
  üç nokta alır: `<files…>` ya da `[files…]`.
- Her seçenek köşeli ayraçta `[--ad]` yazılır. Değer alıyorsa (`type`'ı `"string"` ya da `"number"`) değer gösterilir:
  `[--out=string]`, `[--n=number]`; `choices` varsa onlar gösterilir: `[--level=low|high]`. Boolean seçenekler ve türsüz
  seçenekler yalnızca `[--flag]` olur.
- Sıra, önce `args` sırası, sonra `options` anahtarlarının sırasıdır. Takma adlar (`-f`) ve açıklamalar satırın parçası
  değildir; istersen `desc`'i kendin yazdır.

## Parametreler

- `name` (`string`): komut adı (alt komut için tüm yol, örneğin `"user add"`).
- `args` (`readonly ArgSpec[]`, varsayılan `[]`): sırayla konumsal argümanlar.
- `options` (`Record<string, OptionSpec>`, varsayılan `{}`): adına göre seçenekler.

## Dönüş değeri

`string`: kullanım satırı.

## Örnek

```tsx
import { usageOf } from "march/ui";

const line = usageOf(
  "deploy",
  [{ name: "env", required: true }, { name: "tag" }, { name: "files", rest: true }],
  { force: { alias: "f", type: "boolean" }, level: { type: "string", choices: ["low", "high"] }, out: { type: "string" } },
);
console.log(line);
// deploy <env> [tag] [files…] [--force] [--level=low|high] [--out=string]
```

## Sık yapılan hatalar

- Çıktıda takma adı ya da açıklamayı beklemek: yalnızca adlar, zorunluluk ve değer ipuçları yazılır.
- Alt komut için yalnızca komutun kendi adını vermek: nasıl çağrıldığını söylemesi için tam yolu ver (`"user add"`).
- Bir argümana hem `required: true` hem `default` vermek: zorunlu (`<ad>`) yazılır ama varsayılan yalnızca değer isteğe bağlıyken
  kullanılır. Birini seç.
