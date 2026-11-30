`typeScale({ base, ratio })` bir yazı ayarının on metin boyutunu piksel olarak hesaplar: `2xs xs sm md lg xl 2xl 3xl
4xl 5xl`. `md` gövde boyutudur (`base`); diğer her adım, varsayılan (taban 14, oran 1.2) yerleşik ölçeği verecek şekilde
uydurulmuş sabit üslerle `base × ratio^k`'dır. Editörün Typography sekmesi bunu gösterir; `draftTokens` ise rem
cinsinden `--m-text-*` olarak yazar.

## Ne zaman kullanılır

- Bir yazı ayarının ürettiği boyutları göstermek ya da test etmek: **typeScale**.
- Satır yüksekliği ve ağırlıklar dahil CSS token'ları: **draftTokens**.

## Nasıl çalışır

Her boyut `base × ratio^k` olarak iki ondalığa yuvarlanır ve 9 px'ten küçük olamaz (küçük bir tabanda `2xs` okunaklı
kalsın diye). `k` üsleri -1.32, -0.85, -0.41, 0, 0.73, 1.96, 2.96, 4.53, 6.28 ve 7.98'dir; tam sayı olmamaları
bilerek: katı bir geometrik ölçek yerine 1.2'de yerleşik ölçeği yeniden üretirler. Oran 1 iken her adım `base`'e eşittir
(yine 9'un altına inmez).

## Parametreler

- `t` — `base` (gövde boyutu, px) ve `ratio` (ölçek oranı) içeren nesne; tam bir `DraftType` de olur.

## Dönüş değeri

On tane `{ name: string, px: number }` dizisi.

## Örnek

```ts
import { typeScale } from "march/components/composite/theme-editor";

const sizes = typeScale({ base: 16, ratio: 1.25 });
const md = sizes.find((s) => s.name === "md")!.px; // 16
console.log(sizes.map((s) => `${s.name}=${s.px}px`).join(" "));
```

## Sık yapılan hatalar

- `lg`'nin tam olarak `base × ratio` olmasını beklemek: `lg`'nin üssü 1 değil 0.73'tür.
- Tasarım rem istiyorken piksel değerlerini doğrudan CSS'e koymak; `draftTokens`'ın yaptığı gibi 16'ya böl.
