`SX`, `sx`'in arkasındaki **ölçek tablosudur**: `sx={{ … }}` içinde yazabileceğin her anahtar için izinli değerleri, ya sayı
aralığı (`p: [0, 8]`) ya da sözcükler (`flex: ["row", "col", "wrap", "center", "between", "end", "grow"]`) olarak listeler.
`sx` fonksiyonu ve derleyici nesneni doğrulamak için onu okur; araçlar değerleri sunmak için okur (playground'un `sx`
grubu seçicilerini buradan kurar). Uygulama kodunda nadiren doğrudan kullanırsın.

## Ne zaman kullanılır

- Seçenekleri listeleyen bir araç yazarken (özellik paneli, otomatik tamamlama, `sx` nesneleri için denetleyici).
- Bir anahtarı `sx`'e vermeden önce var olup olmadığına bakmak: `key in SX`.
- Şablonda değer yazarken `SX`'e gerek yok; `sx={{ p: 2 }}` yaz.
- Bir sınıfın ne anlama geldiğini görmek için CSS'e bak; `SX` yalnızca adları listeler.

## Nasıl çalışır

`SX` sabit bir nesnedir (`as const`); TypeScript her anahtarı ve değeri bilir; `sx`'in ve JSX `sx` prop'unun kullandığı
`Sx` tipi bundan türetilir. Her kayıt bir dizidir. Dizi **iki sayıdan** oluşuyorsa tam sayıların kapsayıcı aralığıdır
(`[0, 8]`); değilse izinli sözcüklerin listesidir ve `true` ilk sözcüğü seçer. Anahtarlar:

- boşluk: `p`, `px`, `py`, `pt`, `pb`, `m`, `mx`, `my`, `mt`, `mb`, `gap` (0–8)
- yerleşim: `cols`, `span` (1–12), `flex`, `grid`, `display`, `hide` (`sm`, `md`, `lg`: o genişlik ve altında gizli)
- biçim: `radius` (0–4), `shadow` (0–3), `w` (`auto`, `full`, `sm`, `md`, `lg`, `xl`)
- metin: `text` (`xs`'den `2xl`'e boyutlar, `left` / `center` / `right` hizası, `mono`, `bold`) ve `color` (`muted`, temanın
  renk belirteçleri, marka ve kategori renkleri)

Listede olmayan değer `sx`'in hata fırlatmasına yol açar. Buraya anahtar eklemek tek başına yetmez: karşılık gelen
`m-<anahtar>-<değer>` sınıfları March'ın stil dosyasında da bulunmalıdır.

## Örnek

```tsx
import { SX, sx } from "march";

// list every allowed word for `flex`
const flexWords = SX.flex;                 // ["row", "col", "wrap", "center", "between", "end", "grow"]

// offer a number scale as options
const [lo, hi] = SX.gap as readonly [number, number];
const gapOptions = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);   // [0, 1, …, 8]

// a tiny validator for a settings panel
function isValid(key: string, value: unknown): boolean {
  try { sx({ [key]: value }); return true; } catch { return false; }
}
isValid("gap", 3);   // true
isValid("gap", 99);  // false
```

## Sık yapılan hatalar

- Sayıları piksel sanmak: bunlar temanın boşluk ölçeğinin basamaklarıdır.
- Çalışma anında değer eklemek için tabloyu değiştirmek: sabittir; yeni yardımcı sınıflar CSS de ister.
- Sayı ölçeğini sözcük ölçeğinden dizinin tamamına `typeof` ile ayırmak: ilk öğeye bak (`typeof SX.p[0] === "number"`).
