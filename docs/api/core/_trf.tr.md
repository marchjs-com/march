`_trf(key, values)` `i18n` seçeneğiyle derlenen uygulamalar için bir derleyici çıktı hedefidir: içinde canlı değerler olan
bir metni çevirir. `<p>Send ({count})</p>` yazarsınız; derleme onu `_trf("Send ({0})", [count])` yapar. Onu çağırmazsınız.

## Çözdüğü sorun

"Send (3)" gibi bir mesajın değişen bir parçası vardır. Derleme "Send (" ve ")" parçalarını ayrı çevirseydi çevirmenler
kelime sırasını değiştiremezdi (birçok dilde sayı başka yerde durur). Bu yüzden derleme cümlenin tamamını numaralı yer
tutucularla anahtar yapar ve `_trf` değerleri çevirinin söylediği yere geri koyar.

## Nasıl çalışır

`_trf` reaktif bir getter döndürür. Her çalıştığında:

1. `key`'i etkin dilin mesajlarında arar (çeviri yoksa `_tr` gibi anahtarın kendisi);
2. sonucu `{0}`, `{1}`, … yer tutucularında böler;
3. her yer tutucuyu `values` içindeki aynı sıradaki değerle değiştirdiği, geri kalanı metin bıraktığı bir dizi döndürür.

Değerler metne çevrilmez: düğüm ya da getter (`() => $count()`) olabilirler; yani canlı bir sayı ya da bir öğe cümlenin içinde
durup kendi başına güncellenmeye devam eder. Karşılığı olmayan yer tutucu düz metin kalır. Getter `locale` sinyalini
okuduğundan dil değişimi yalnızca bu metni yeniden kurar.

```js
messages("tr", { "Send ({0})": "Gönder ({0})" });
_trf("Send ({0})", [() => $count()])   // en: ["Send (", fn, ")"]   tr: ["Gönder (", fn, ")"]
```

## Parametreler

- `key` — `{0}`, `{1}`… yer tutucuları olan kaynak metin.
- `values` — yer tutucu sırasına göre değerler (metin, düğüm ya da getter).

## Dönüş değeri

Metin ve değerlerden oluşan bir dizi döndüren reaktif getter.

## Örnek

```tsx
import { messages } from "march";

messages("tr", { "{0} of {1} done": "{0} / {1} tamamlandı" });

export function Progress() {
  let $done = 3;
  const total = 10;
  // Compiled with i18n: the text becomes _trf("{0} of {1} done", [$done, total]); the Turkish order differs
  return <p>{$done} of {total} done</p>;
}
```

## Sık yapılan hatalar

- Çeviri anahtarını elle, kaynaktan farklı yer tutucu numaralarıyla yazmak: numaralar, kaynak metindeki değer sırasıyla
  eşleşmelidir.
- Sözlükte burada `{name}` biçiminde adlı yer tutucu kullanmak: `_trf` yer tutucuları sayıdır (`{0}`); adlı olanlar `t()`'ye
  aittir.
