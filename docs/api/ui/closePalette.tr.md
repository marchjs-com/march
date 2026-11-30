`closePalette()`, komut paletini koddan kapatır. Palet Escape'e basınca, dışına tıklayınca ya da bir sonucu çalıştırınca
zaten kendiliğinden kapanır; kendi kodunun kapatması gerektiğinde bu işlevi çağır: örneğin başka bir yerden tetiklediğin
bir eylem odağı taşıyorsa ya da bir yol değişimi paleti kapatmalıysa.

## Nasıl çalışır

Paletin paylaşılan açık durumunu `false` yapar. Pencere (`Dialog`) kapanır ve odağı palet açılmadan önce odakta olan
öğeye geri verir. Palet zaten kapalıysa bir şey yapmaz.

Paletten bir komut ya da sayfa çalıştırmak, önce paleti kapatır sonra komutu çalıştırır; yani bir komutun `run`'ının
`closePalette()` çağırması gerekmez.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { closePalette, paletteOpen, openPalette } from "march/ui";
import { effect } from "march";

// Close the palette whenever the user navigates by another route
effect(() => {
  void currentPath();       // your router signal
  if (paletteOpen()) closePalette();
});

// A toggle for a toolbar button
const togglePalette = () => (paletteOpen() ? closePalette() : openPalette());
```

## Sık yapılan hatalar

- Paleti kapatmak için bir komutun `run`'ı içinde çağırmak: `run` çağrıldığında palet zaten kapalıdır.
- Yazılan metnin korunmasını beklemek: her açılış boş bir aramayla başlar.
