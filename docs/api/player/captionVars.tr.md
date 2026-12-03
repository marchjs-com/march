`captionVars(p)`, `CaptionPrefs` değerini altyazı parçalarının okuduğu CSS özel özelliklerine çevirir: `--m-cap-scale`, `--m-cap-size`, `--m-cap-color`, `--m-cap-bg`, `--m-cap-edge` ve `--m-cap-font`. Nesneyi bir `style` içine koyun; içindeki her şey izleyicinin görünümünü izler.

## Ne zaman kullanılır

- Kendi altyazı, şarkı sözü ya da alt yazı metninizi çiziyor ve izleyicinin ayarlarını izlemesini istiyorsanız.
- Farklı bir görünümü tek bir kapla sınırlayacaksanız (önizleme): değişkenleri yalnız o kapta ayarlayın.
- Kutunun konumu (üst ya da alt) için değil: o `position` alanıdır, yerleşiminiz onu kendisi okur.

## Parametreler

- `p`: bir `CaptionPrefs`. `captionPrefs()`'ten gelmediyse önce `cleanPrefs()`'ten geçirin.

## Dönüş değeri

Değişken adlarından metinlere bir kayıt. `--m-cap-size`, `calc(var(--m-cap-base) * size)` değeridir; üst kapta `--m-cap-base` tanımlı olmalı (kaplama tanımlar). `--m-cap-bg`, saydamlık 0 iken `transparent`, değilse kutu renginin saydamlıkla karıştırılmış halidir. `--m-cap-edge`, `edgeShadow()`'dan gelir. `--m-cap-font`, `CAPTION_FONTS` yığını ya da yazıldığı gibi aile.

## Örnek

```tsx
import { captionPrefs, captionVars, cleanPrefs } from "march/player";

const prefs = captionPrefs();

export const MyCaption = (p: { text: string }) => (
  <div style={() => ({ "--m-cap-base": "1.25rem", ...captionVars(cleanPrefs(prefs())) })}>
    <span style={{ fontFamily: "var(--m-cap-font)", fontSize: "var(--m-cap-size)", color: "var(--m-cap-color)",
      background: "var(--m-cap-bg)", textShadow: "var(--m-cap-edge)" }}>{p.text}</span>
  </div>
);
```

## Sık yapılan hatalar

- `--m-cap-base` tanımlamayı unutmak: onsuz `--m-cap-size` geçerli bir boyut olmaz. Kapta bir temel yazı boyutu tanımlayın.
- `position` değerinin değişkenlerde görünmesini beklemek: görünmez.
