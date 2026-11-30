`toneScale(color)` bir rengin tanıdık on basamaklı ölçeğini üretir: `50 100 200 300 400 500 600 700 800 900`. `500`
rengin kendisidir, altındaki basamaklar beyaza doğru açık tonlar, üstündekiler siyaha doğru koyu tonlardır. Colors
sekmesi bunu vurgunun altında gösterir; `draftTokens` ise `--m-primary-50` … `--m-primary-900` olarak yazar.

## Ne zaman kullanılır

- Tek bir marka renginden üzerine gelme, basılı, ince arka plan ve kenarlık tonları: **toneScale**.
- Ton değil boyut: **typeScale**.
- Eksiksiz tema: **draftFromColor**.

## Nasıl çalışır

Her basamak için renk beyazla (500'ün altı: %92, %84, %68, %50, %26) ya da siyahla (500'ün üstü: %14, %30, %46,
%62) karıştırılır ve `#rrggbb` olarak yazılır. 500. basamak girdinin `#rrggbb`'ye normalleştirilmiş halidir.
Ayrıştırılamayan renk her basamakta değişmeden döner. Ölçek sRGB'de basit doğrusal karışımdır; kontrast garantisi
vermez, bir basamak üzerindeki metni `contrastAudit` ya da `contrast` ile denetle.

## Parametreler

- `color` — renk ayrıştırıcının okuduğu her CSS rengi (hex, `rgb()`, `hsl()` …). Alfa atılır.

## Dönüş değeri

50'den 900'e on tane `{ step: number, color: string }` dizisi.

## Örnek

```tsx
import { For } from "march";
import { toneScale } from "march/components/composite/theme-editor";

const tones = toneScale("#0e7490");

export const Tones = () => (
  <div style={{ display: "flex" }}>
    <For each={tones}>
      {(t) => <span style={{ background: t().color, inlineSize: "2.5rem", blockSize: "2.5rem" }} title={String(t().step)} />}
    </For>
  </div>
);
```

## Sık yapılan hatalar

- 500. basamağın girdi metnine eşit olduğunu sanmak: normalleştirilir (`#0E7490` → `#0e7490`).
- Açık tonları beyaz üzerinde metin için kullanmak: dolgu içindirler; önce test et.
