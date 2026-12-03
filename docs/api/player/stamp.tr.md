`stamp(sec)`, bir zamanı insanların dökümde okuduğu gibi yazar: `"1:23"`, bir saatten sonra `"1:02:03"`. Her zaman aşağı yuvarlar; bir damga henüz gelmemiş bir anı hiç göstermez.

## Ne zaman kullanılır

- Bir paragrafın ya da yorumun önündeki tıklanabilir zaman damgası.
- Kesir göstermemesi gereken her "ortamda zaman" etiketi.
- Kesirli düzenleme alanları için `fieldTime()`, genişlik ve saat kuralı olan oynatıcı saati için `clockText()` kullanın.

## Parametreler

- `sec`: saniye. Negatif ya da sayı olmayan değerler 0 sayılır; kesirler yuvarlanmaz, kesilir.

## Dönüş değeri

Bir metin: dolgusuz dakika, iki basamaklı saniye (`"0:09"`, `"12:34"`) ve yalnız gerektiğinde saat kısmı (`"1:02:03"`). `stamp(59.9)`, `"1:00"` değil `"0:59"`'dur.

## Örnek

```tsx
import { stamp } from "march/player";

stamp(9); // "0:09"
stamp(83.9); // "1:23"
stamp(3723); // "1:02:03"
stamp(-5); // "0:00"

export const Mark = (p: { t: number; onSeek: (s: number) => void }) => (
  <button onClick={() => p.onSeek(p.t)}>{stamp(p.t)}</button>
);
```

## Sık yapılan hatalar

- `"00:09"` beklemek: dakika kısmı doldurulmaz.
- Bir ortam uzunluğunu göstermek için kullanmak: uzunluk yukarı yuvarlanmalı ya da `clockText()` ile gösterilmeli.
