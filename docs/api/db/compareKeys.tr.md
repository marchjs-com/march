`compareKeys(a, b)` iki veritabanı anahtarını IndexedDB'nin sıraladığı biçimde karşılaştırır ve `Array.prototype.sort` ile
kullanabileceğiniz bir sayı döndürür: `a` önce gelecekse negatif, `b` gelecekse pozitif, eşitse `0`. `march/db` bunu bellek
içi arka ucunda, `inRange` için ve değişiklikleri canlı sorgularla eşleştirmek için kullanır; kendi kodunuz anahtarları
aynı biçimde sıralasın diye dışa aktarılır.

## Ne zaman kullanılır

- Bir anahtar dizisini (ya da kayıtları anahtara göre) veritabanının sıralayacağı düzende sıralamak:
  `keys.sort(compareKeys)`.
- Tarih ya da dizi olabilecek iki anahtarın eşitliğini denetlemek (`compareKeys(a, b) === 0`); `===` burada başarısız
  olur.
- Veritabanı dışındaki sıradan metin ya da sayılar için: düz karşılaştırma kullanın. Bu, `march/db`'nin yanında çalışan
  kod için iç tesisat niteliğindedir.

## Nasıl çalışır

IndexedDB anahtarları önce **türe**, sonra tür içinde sıralar:

1. sayılar (sayısal olarak);
2. tarihler (zamana göre);
3. dizgiler (UTF-16 kod birimi sırasıyla: `"B" < "a"`, yerel kural yok);
4. ikili veri (`ArrayBuffer` ya da tipli diziler, bayt bayt; biri diğerinin öneki ise kısa olan önce);
5. diziler (aynı kurallarla öğe öğe; uzun bir dizinin öneki olan kısa dizi önce gelir).

Yani her sayı her dizgiden önce sıralanır ve `[1, "a"]`, `[1]`'den sonra ama `[2]`'den önce gelir. Diğer türdeki değerler
(boolean, `null`, düz nesneler) geçerli anahtar değildir; hepsi birbirine eşit sıralanır ve `0` verir, bu yüzden onlara
güvenmeyin.

Düz bir karşılaştırıcı olduğundan sayılar için `a - b`, tarihler için milisaniye farkını döndürür: tam değere değil,
işarete bakın.

## Parametreler ve dönüş değeri

- `a`, `b`: iki anahtar (`DbKey`: sayı, dizgi, `Date`, ikili ya da bunların dizisi).
- Bir `number` döndürür: `< 0`, `0` ya da `> 0`.

## Örnek

```ts
import { compareKeys } from "march/db";

// Order mixed keys exactly like an IndexedDB index would
const keys = ["b", 3, new Date(2026, 0, 1), ["x", 2], "a", ["x", 1], 1];
keys.sort(compareKeys);
// 1, 3, the date, "a", "b", ["x", 1], ["x", 2]

// Date keys are equal by time, not by identity
compareKeys(new Date(2026, 0, 1), new Date(2026, 0, 1)); // 0
```

## Sık yapılan hatalar

- Tarihleri ya da dizileri `===` ile karşılaştırmak: eşit iki anahtar farklı nesnelerdir.
- İnsana uygun metin sıralaması için kullanmak: yerel kurallara uymaz (`localeCompare` uyar).
- boolean, `null` ya da nesne vermek: geçerli anahtar değildir ve `0` olarak karşılaştırılır.
