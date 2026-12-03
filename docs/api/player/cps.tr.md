`cps(cue)`, bir ipucunun okuma hızıdır: izleyicinin her saniye kaç karakter okuması gerektiği. Altyazı kılavuzları genelde 17 ile 21 arasında tutar; üstünde insanlar satır kaybolmadan okuyamaz. Altyazı düzenleyicisi bunu bir ölçer olarak çizer ve hızlı ipuçlarını işaretler.

## Ne zaman kullanılır

- Bir altyazı parçasını doğrular ya da denetler ve fazla hızlı ipuçlarını işaretlemek istediğinizde.
- Kendi düzenleyicinizde bir ipucunun yanında okuma hızı çubuğu gösterirken.
- Dakikadaki kelime olarak konuşma hızı için değil: karakter sayar.

## Parametreler

- `cue`: bir `Cue`; yalnız `start`, `end` ve `text` okunur.

## Dönüş değeri

Bir sayı, saniyedeki karakter. Ardışık boşluklar tek boşluk sayılır, uçlar kırpılır. Süresi olmayan (bitişi başlangıçtan sonra olmayan) ipucu, metni varsa `Infinity`, boşsa `0` döndürür.

## Örnek

```tsx
import { cps } from "march/player";

const cue = { start: 10, end: 12, text: "Bu satır iki saniyede okunmalı." };
cps(cue); // 15.5 characters per second

const tooFast = (track: { cues: { start: number; end: number; text: string }[] }) =>
  track.cues.filter((c) => cps(c) > 21);
```

## Sık yapılan hatalar

- Bir sınırla karşılaştırırken `Infinity`'yi ele almamak: sıfır uzunluklu bir ipucu sonsuz hızlıdır; çoğu zaman işaretlemek istediğiniz de budur.
- `text` içine koymadığınız konuşan adlarını ya da ses etiketlerini saymayı beklemek: yalnız `cue.text` ölçülür.
