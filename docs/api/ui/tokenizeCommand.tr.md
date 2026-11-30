`tokenizeCommand(line)`, bir komut satırını bir kabuğun yaptığı gibi **sözcüklere** böler; böylece boşluk içeren tırnaklı metin
tek sözcük kalır: `deploy "my app" --env=prod` → `["deploy", "my app", "--env=prod"]`. `Terminal` her satırda bunu çağırır;
komut satırlarını kendin okuyorsan sen de kullanırsın.

## Ne zaman kullanılır

- Kendi komut satırını (sohbet eğik çizgi komutu, `anahtar:"değer"` sözcüklü arama kutusu) yazıyor ve kabuk benzeri bölme
  istiyorsan.
- Terminal komutlarını test ediyorsan: satırı böl, sonra sözcükleri `parseArgs`'a ver.
- Yalnızca bir `Terminal` kullanıyorsan hiç çağırmazsın: terminal yapar.

## Nasıl çalışır

Satır karakter karakter okunur:

- Boşluk ya da sekme sözcüğü bitirir (arka arkaya birkaçı tek ayraç sayılır; baştakiler ve sondakiler yok sayılır).
- `"çift"` ya da `'tek'` tırnak metni gruplar; tırnaklar kaldırılır. İçerideki öteki tür tırnak sıradan karakter olarak
  kalır (`"it's"` → `it's`).
- `\` sonraki karakteri düz karakter yapar ve kendisi kaldırılır: `a\ b` tek sözcük `a b`'dir, `\"` sözcüğe tırnak karakteri
  koyar. Sonunda arkasında bir şey olmayan `\` ters eğik çizgi olarak kalır.
- **Boş tırnaklı dize** bir sözcüktür: `say ""` → `["say", ""]`.
- Kapanmamış tırnak hata vermez: satırın kalanı o sözcüğün parçası olur.
- Başka hiçbir şey özel değildir: değişken açılımı, joker karakter, boru ya da `;` yok.

## Parametreler

- `line` (`string`): yazılan satır.

## Dönüş değeri

`string[]`: sözcükler, sırayla (boş satır için boş dizi).

## Örnek

```tsx
import { tokenizeCommand, parseArgs } from "march/ui";

// The same two steps Terminal runs for every line you type.
const words = tokenizeCommand(`deploy "my app" --env=prod -f`);
// -> ["deploy", "my app", "--env=prod", "-f"]

const [name, ...rest] = words;
const parsed = parseArgs(rest, [{ name: "target", required: true }], { env: { type: "string" }, force: { type: "boolean", alias: "f" } });
console.log(name, parsed.args.target, parsed.options.env, parsed.options.force);
// deploy my app prod true
```

## Sık yapılan hatalar

- Bunun yerine `line.split(" ")` kullanmak: boşluklu tırnaklı sözcükler parçalanır ve çift boşluk boş sözcük üretir.
- Tırnakların korunmasını beklemek: kaldırılır; `"a b"` → `a b`.
- Kabuk özelliklerini (değişkenler, joker karakterler, borular) beklemek: yoktur.
