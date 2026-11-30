`formatMask(value, spec)`, bir değeri maskeyle biçimlendirir ve bir girdi öğesi olmadan görünen metni döndürür. Saklanan
veriyi kişinin yazdığı gibi göstermek için kullanın: tablo hücresindeki telefon, makbuzdaki kart numarası, sunucuda
çizilen sayfadaki IBAN. Saklanan değer genellikle ham `"5551234567"`'dir; çıktı `"(555) 123 45 67"` olur.

## Ne zaman kullanılır

- Değerleri tablolarda, boru hatlarında, etiketlerde, e-postalarda, sunucuda göstermek: **formatMask**.
- Görünen metinden ham değeri geri almak: `unmask`.
- Metin, ham değer, tamamlık ve hata tek çağrıda: `maskInfo`.
- Girdide canlı düzenleme: `TextInput mask` ya da `maskInput`.

## Parametreler

- `value` — ham karakterler ya da biçimlendirilmiş metin; ikisi de olur (maske önce ayrıştırır). `null` / `undefined`
  `""` verir.
- `spec` — herhangi bir `MaskSpec`: desen metni, dizi, hazır maske, `date()`, `number()`…

## Dönüş değeri

Bir metin: görünen metin. Eksik değer doldurulmuş kısmı verir (`"(555) 12"`), şablonla tamamlanmaz. Maskenin reddettiği
karakterler atılır.

## Örnek

```tsx
import { formatMask, number } from "march/mask";

const PHONE = "(999) 999 99 99";

function Row(props: { user: { name: string; phone: string; balance: number } }) {
  return <tr>
    <td>{props.user.name}</td>
    <td>{formatMask(props.user.phone, PHONE)}</td>
    <td>{formatMask(props.user.balance, number({ decimals: 2, prefix: "₺", locale: "tr" }))}</td>
  </tr>;
}

formatMask("5551234567", PHONE);      // "(555) 123 45 67"
formatMask("(555) 123", PHONE);       // "(555) 123"
```

## Sık yapılan hatalar

- Çizim işlevinde spec nesnesi yazmak: her seferinde derlenir (bkz. `compile`). Sabit kullanın.
- Doğrulama için kullanmak: hata bildirmez. `maskInfo(value, spec).error` kullanın.
