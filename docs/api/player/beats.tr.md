`beats(bpm, span, offset?)`, vuruş zamanlarını listeler: `offset`'ten başlayarak her `60 / bpm` saniyede bir, `span`'e kadar. Altyazı düzenleyicisi, tempo verdiğinizde bunları ızgara olarak çizer ve ipuçlarını onlara yapıştırır.

## Ne zaman kullanılır

- Bilinen tempolu bir müziğe şarkı sözü zamanlarken.
- `snapTo()` için yapışma listesi kurarken ya da zaman çizelgesine ızgara çizgileri çizerken.
- Vuruş algılama için değil: yalnız bildiğiniz bir tempoyu çarpar.

## Parametreler

- `bpm`: dakikadaki vuruş. Sıfır, negatif ya da sayı olmayan değer boş liste verir.
- `span`: dahil edilecek son zaman, saniye (genelde ortamın süresi).
- `offset`: ilk vuruşun düştüğü yer, varsayılan 0. Müzik bir sessizlikten sonra başlıyorsa kullanın.

## Dönüş değeri

Saniyelerden oluşan bir dizi, her biri binde bire yuvarlanır. Liste `span`'de ya da 20.000 vuruştan sonra, hangisi önce gelirse orada biter.

## Örnek

```tsx
import { beats } from "march/player";

beats(120, 3); // [0, 0.5, 1, 1.5, 2, 2.5, 3]
beats(60, 4, 0.25); // [0.25, 1.25, 2.25, 3.25]

const grid = beats(96, duration, introSeconds); // a song at 96 bpm that starts after an intro
```

## Sık yapılan hatalar

- Tempo yerine ölçü uzunluğu vermek: `bpm` vuruş sayar; 120 bpm'de 4/4 bir ölçü 4 vuruş, yani iki saniyedir.
- Girişi olan bir şarkıda `offset`'i unutmak; ızgara giriş süresi kadar kayar.
