`addMonths(iso, n)`, bir ISO tarihini (`"YYYY-MM-DD"`) tam takvim ayı kadar ileri ya da geri taşır ve yeni ISO metnini
döndürür. "Gelecek ay", "3 ay sonra" ya da "bir yıl önce" (`n = -12`) için doğru araçtır; çünkü ayların uzunluğunun aynı
olmadığını bilir.

## Ne zaman kullanılır

- Ay tabanlı adımlar: aylık abonelik yenilemesi, takvimin "sonraki ay" oku, fatura dönemi.
- Gün tabanlı adımlar için: `addDays()` kullanın.
- Tam hafta kaydırmak için: `addDays(iso, 7 * n)`.

## Parametreler

- `iso`: `"YYYY-MM-DD"` biçiminde tarih (doğrulanmaz: kullanıcı metnini kendiniz denetleyin).
- `n`: ay sayısı; negatif değer geriye gider. On iki ay bir yıldır.

## Dönüş değeri

Yeni bir ISO tarihi. Hedef ayda o gün varsa ayın günü korunur; yoksa o ayın son gününe **kısaltılır**.

## Nasıl çalışır

Önce yıl ve ay kaydırılır (Aralık ya da Ocak'ı aşan kaydırma komşu yıla taşar), hedef ayın uzunluğuna bakılır ve gün,
özgün gün ile bu uzunluğun küçüğü olur. Her şey UTC'de yapılır; saat dilimi ve yaz saati sonucu hiç etkilemez.

## Örnek

```ts
import { Button, addMonths } from "march/ui";

addMonths("2026-11-30", 1);   // "2026-12-30"
addMonths("2026-12-15", 1);   // "2027-01-15"  (rolls into the next year)
addMonths("2026-01-31", 1);   // "2026-02-28"  (clamped: February has no 31st)
addMonths("2028-01-31", 1);   // "2028-02-29"  (leap year)
addMonths("2026-03-31", -1);  // "2026-02-28"

// Calendar navigation with March JSX
let $month = "2026-11-01";
const Nav = () => (
  <div>
    <Button on:click={() => ($month = addMonths($month, -1))}>Previous</Button>
    <Button on:click={() => ($month = addMonths($month, 1))}>Next</Button>
  </div>
);
```

## Sık yapılan hatalar

- Zincirleyip eski değere dönmeyi beklemek: `addMonths(addMonths("2026-01-31", 1), 1)` sonucu `"2026-03-31"` değil
  `"2026-03-28"`dir; çünkü ilk adım günü zaten kısalttı. Toplamı bir kerede ekleyin: `addMonths("2026-01-31", 2)`.
- "Bir ay" için `addDays(d, 30)` kullanmak: sonuç kayar.
