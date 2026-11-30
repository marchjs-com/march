`applyPipe(name, value, ...args)` bir biçimlendirme borusunu (pipe) adıyla çalıştırır. Derleyicinin JSX'teki boru
sözdizimi için çağırdığı fonksiyondur: `{price | money("EUR")}` ifadesi `applyPipe("money", price, "EUR")` olur. Aynı
biçimlendirmeye düz kodda ihtiyacınız olduğunda siz de çağırabilirsiniz.

## Boru nedir

Boru, ham veriyi gösterilecek şeye (tarih, fiyat, dosya boyutu) çeviren küçük bir `(value, ...args) => text`
fonksiyonudur. Borular etkin dili (`locale()`) okur; bu yüzden aynı şablon Almancada `1.234,50 €`, İngilizcede `€1,234.50`
yazar ve dil değişince yeniden çizilir. Tarayıcının `Intl` biçimlendiricilerini kullanır ve önbelleğe alır.

## Yerleşik borular

| boru | örnek | sonuç |
|---|---|---|
| `date` | `{d \| date}` / `date("long")` | stiller `short`, `medium` (varsayılan), `long`, `full` ya da bir `Intl` seçenek nesnesi |
| `time` | `{d \| time}` | varsayılan kısa `timeStyle` |
| `datetime` | `{d \| datetime}` | tarih ve kısa saat |
| `relative` | `{d \| relative}` | "3 saat önce", "yarın" |
| `number` | `{n \| number(2)}` | gruplu, isteğe bağlı sabit basamak |
| `money` | `{n \| money("EUR", 2)}` | para birimi (varsayılan `USD`) |
| `percent` | `{0.256 \| percent(1)}` | "%25,6" (basamak varsayılanı 0) |
| `compact` | `{12500 \| compact}` | "12,5 B" gibi kısaltma |
| `bytes` | `{n \| bytes}` | "1.5 MB" (1024'lük adımlar) |
| `upper` / `lower` / `title` | `{s \| title}` | dile duyarlı büyük/küçük harf |
| `truncate` | `{s \| truncate(20)}` | "…" ile keser (varsayılan 40) |
| `default` | `{v \| default("—")}` | `null` / `""` için yedek değer |
| `json` | `{o \| json}` | girintili JSON |
| `list` | `{arr \| list}` | "A, B ve C" |

Tarihler `Date`, epoch milisaniye ya da saniye, ISO metni veya `{ seconds }` zaman damgası kabul eder. Geçersiz tarih boş
metin verir. Eksik ya da sayı olmayan değerler de `NaN` değil boş metin verir.

## Parametreler

- `name` — borunun adı.
- `value` — biçimlendirilecek değer.
- `...args` — borunun argümanları (`"EUR"`, `2`, bir stil).

## Dönüş değeri

Yerleşik metin boruları için `string`; `pipe(name, fn)` ile kaydettiğiniz boru için `unknown` (düğüm de döndürebilir).
Kimsenin kaydetmediği ad için `unknown pipe "x" (register it with pipe())` hatası fırlatır.

## Örnek

```tsx
import { applyPipe, pipe } from "march";

pipe("initials", (v: string) => v.split(" ").map((w) => w[0]).join(""));

export function Invoice(props: { due: Date; total: number; owner: string }) {
  return (
    <p>
      {props.owner | initials} owes {props.total | money("EUR")} by {props.due | date("long")}
    </p>
  );
}

// the same in plain code
const label = applyPipe("money", 1234.5, "EUR"); // "€1,234.50"
```

## Sık yapılan hatalar

- JavaScript'in bit düzeyi "veya"sının beklendiği yerde `|` kullanmak: JSX süslü parantezleri içinde March onu boru olarak
  okur. Bit işlemlerini parantez içinde yazın.
- Düz kodda çağırdığınız borunun dil değişimini izlemesini beklemek: çağrı dili bir kez okur. JSX'te şablon etkisi içinde
  çalıştığı için reaktiftir.
