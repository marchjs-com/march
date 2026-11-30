`email(value)` tek bir soruyu yanıtlar: bu metin bir e-posta adresi biçiminde mi? DOM'u ve sinyali olmayan, `true` ya da
`false` döndüren düz bir işlevdir; form, sunucu işleyicisi ve tablo hücresinde aynı şekilde çalışır.

## Ne zaman kullanılır

- Adresi kendi kodunda denetlemek (gönderme işleyicisi, CSV içe aktarma, sunucu yolu): **email**.
- Kullanıcı yazarken denetleyen alan: `march/mask/presets`'teki `email()` maskesi; bu işlevi kullanır.

## Parametreler ve dönüş değeri

`value` herhangi bir şey olabilir; `null`, `undefined` ve sayılar metne çevrilir. Metin önce kırpılır. En çok 254
karakter olup tek `@` taşıyorsa, öncesinde en az bir karakter, noktalı bir alan adı, en az iki karakterlik son parça varsa ve
boşluk, tırnak, parantez, `,` `:` `;` `<` `>` ya da ters eğik çizgi ile `..` yoksa `true` döner. Diğer her şey `false`'tur.

Denetim bilerek basittir. `a@b.co` ile `first.last+tag@mail.example.com`'u kabul eder; `a@b`, `a b@c.de` ve `a@@c.de`'yi
reddeder. Hiçbir sunucuya bağlanmaz: doğru biçimli adres var olmayabilir. Tek kanıt, ileti gönderip sahibinden onay almaktır.

## Örnek

```ts
import { email } from "march/mask/validators";

email("ada@example.com");   // true
email("  ada@example.com ");// true: spaces around are trimmed
email("ada@example");       // false: no dot in the domain
email("ada@@example.com");  // false

// in a submit handler
function submit(form: { mail: string }) {
  if (!email(form.mail)) return { error: "Geçerli bir e-posta adresi gir" };
  return { ok: true };
}
```

## Sık yapılan hatalar

- Küçük harfe çevirme denetimin parçası değildir; kaydetmeden ya da karşılaştırmadan önce kendin yap.
- Basit denetimlerin ödünü, alışılmadık geçerli adresleri reddetmesidir; yasal her adresi kabul etmen gerekirse yalnızca
  e-postayla doğrula.
