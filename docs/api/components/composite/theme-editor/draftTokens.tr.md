`draftTokens(draft, all?)`, bir taslağın renklerin üstüne tanımladığı ek tasarım token'larını `--m-` öneki olmadan bir
nesne olarak döndürür (`{ "text-md": "0.875rem", "radius-1": "9px", … }`). `draftToTheme`'in kurduğu `ThemeDef`'in
`tokens` alanıdır; `themeCss` bunları `--m-text-md`, `--m-radius-1` gibi değişkenlere çevirir.

## Ne zaman kullanılır

- Bir taslağın renk dışında ne değiştirdiğine bakmak ya da test etmek: **draftTokens**.
- Bitmiş tema tanımı: **draftToTheme**.
- Yalnız boyutlar: **typeScale**; yalnız vurgu tonları: **toneScale**.

## Nasıl çalışır

Gruplar; her biri yalnız yerleşik değerden farklıysa yazılır (`all: true` ile her zaman):

- yazı: `text-2xs` … `text-5xl` (`base` ve `ratio`'dan, rem olarak), `leading`, `leading-tight`, `weight-medium`,
  `weight-semibold`, `weight-bold`, `font-mono`.
- biçim: `radius-1` … `radius-4` (taban yarıçap `spread` ile basamaklanır), `space-*` ve yoğunluk normal değilse
  `control-h`, `control-h-sm`, `control-h-lg`; `shadow-1` … `shadow-4` (`shadow` ile ölçeklenir, 0'da `none`) ve `border-w`.
- hareket: `dur-fast`, `dur`, `dur-slow`, `ease`, `ease-out`, `ease-spring`.
- her zaman: `primary-50` … `primary-900`, açık modun `primary` renginin ton ölçeği.

## Parametreler

- `draft` — bir `ThemeDraft`.
- `all` — yerleşik değerlere eşit token'ları da yazmak için `true`. Varsayılan `false`.

## Dönüş değeri

`Record<string, string>`.

## Örnek

```ts
import { draftFromColor, draftTokens } from "march/components/composite/theme-editor";

const d = draftFromColor("#0e7490");
d.type.base = 16;
d.shape.radius = 6;
const tokens = draftTokens(d);
console.log(tokens["text-md"], tokens["radius-1"]); // "1rem" and a px value
console.log("dur" in tokens); // false: motion is still the default
```

## Sık yapılan hatalar

- Renkleri burada aramak: onlar `draft.light` / `draft.dark` içindedir (her şey için `draftVars`'a bak).
- Sonucu `--m-` öneki olmadan doğrudan CSS'e yazmak.
