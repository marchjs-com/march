`countLabel(n, max = 99)` bir sayıyı rozetin gösterdiği kısa metne çevirir: `max`'a kadar sayının kendisi, üstünde
`"<max>+"`. `countLabel(7)` sonucu `"7"`, `countLabel(120)` sonucu `"99+"`'dır. Badge'in sayaç rozetleri için
kullandığı biçimleyicidir; kendi işaretlemen (özel bir bildirim noktası, tarayıcı sekmesinin başlığı) sayıları aynı
biçimde sınırlasın diye dışa açılmıştır.

## Ne zaman kullanılır

Bir sayıyı Badge dışında gösterirken sayfadaki rozetlerle uyumlu olsun istiyorsan kullan: tarayıcı sekmesinin
başlığında `(99+) Inbox`, bir canvas çizimi. Badge içinde çağırmazsın: `<Badge count={n} max={999} />` zaten onu
kullanır; başka bir biçim ("1,2k") gerekiyorsa Badge'in `format` prop'u onun yerini alır.

## Parametreler

- `n` — sayı. `String(n)` ile yazılır, bu yüzden tam sayı ver; yerel biçimlendirme ve binlik ayırıcı yoktur.
- `max` — tam olarak yazılan en büyük sayı. Varsayılan 99.

## Dönüş değeri

Bir metin: `n <= max` ise `String(n)`, değilse `` `${max}+` ``. Sıfır ve negatif sayılar olduğu gibi döner; sıfır
sayacı gizlemek çağıranın işidir (Badge, `showZero` yoksa gizler).

## Örnek

```ts
import { countLabel } from "march/data";
import { effect } from "march";

countLabel(5);          // "5"
countLabel(100);        // "99+"
countLabel(1200, 999);  // "999+"

// the browser tab's title caps its number like the badges on the page
function syncTitle(unread: () => number) {
  effect(() => {
    const n = unread();
    document.title = n ? `(${countLabel(n)}) Inbox` : "Inbox";
  });
}
```

## Sık yapılan hatalar

- Kesirli sayı ya da metin vermek: değer olduğu gibi yazılır (`"3.5"`, ya da sayıyla karşılaştırılan bir metin).
- Yerel rakam ya da ayırıcı beklemek (`"1.234"`): `Intl.NumberFormat` ile kendi biçimleyicini yaz (ve Badge'in
  `format`'ına ver).
- Ekran okuyucu metninin gerçek sayıya ihtiyaç duyduğunu unutmak: "99+" etiketiyle birlikte neyin sayıldığını söyleyen
  bir erişilebilir ad gelmeli.
