`vuDb(level, reference?)` doğrusal bir ses düzeyini (march/audio kaynaklarının ve `StereoVu`'nun `value`'sunun verdiği
gibi 0 ile 1 arası bir genliği), `reference` düzeyinin tam 0 VU okunduğu bir VU ölçeğinde desibele çevirir. StereoVu
ibrelerini yerleştirmek ve tepe ışığının ne zaman yanacağına karar vermek için bu formülü kullanır; düzeyleri aynı
ölçekte etiketleyebilmen, kaydedebilmen ya da karşılaştırabilmen için dışa açılmıştır; örneğin bir ölçerin yanında
"-3.2 dB" göstermek ya da kırpılmadan önce uyarmak için.

## Parametreler

- `level` — doğrusal düzey, 0–1 (1 dijital tam ölçektir). 1'in üstündeki değerler tam ölçeğin ötesinde pozitif dB
  verir.
- `reference` — 0 VU okunması gereken düzey. Varsayılan `0.5` (−6 dBFS). Yaygın stüdyo ayarı: `0.126` (−18 dBFS).

## Dönüş değeri

dB cinsinden `20 · log10(level / reference)`. Referansın üstünde sonuç pozitif, altında negatiftir. `0` (ya da daha
küçük) düzey `-Infinity` döndürür: sessizliğin sonlu bir dB değeri yoktur; biçimlendirmeden önce bunu denetle.

| `level` | `reference` 0.5 | `reference` 0.126 |
|---|---|---|
| 1 | +6,0 | +18,0 |
| 0.5 | 0 | +12,0 |
| 0.126 | −12,0 | 0 |
| 0.05 | −20,0 | −8,0 |
| 0 | −∞ | −∞ |

## Örnek

```tsx
import { vuDb, StereoVu } from "march/ui";

function MeterWithReadout(props: { left: () => number; right: () => number }) {
  // show the louder channel as text, with silence spelled out
  const label = () => {
    const db = vuDb(Math.max(props.left(), props.right()), 0.126);
    return db === -Infinity ? "silence" : `${db.toFixed(1)} VU`;
  };
  return <div>
    <StereoVu value={() => [props.left(), props.right()]} reference={0.126} />
    <output>{label()}</output>
  </div>;
}
```

## Sık yapılan hatalar

- Sonucu doğrudan biçimlendirmek: `(-Infinity).toFixed(1)` "-Infinity" metnini verir. Önce sessizliği karşıla.
- Burada StereoVu'dakinden farklı bir `reference` kullanmak: sayılar ibrelerle çelişir.
- dBFS ya da LUFS değerleri vermek: doğrusal 0–1 bir düzey bekler. LUFS okumaları march/audio'nun `loudness()`'ından
  gelir.
