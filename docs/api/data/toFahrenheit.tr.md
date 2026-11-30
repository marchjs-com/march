`toFahrenheit(c)`, bir sıcaklığı Celsius dereceden Fahrenheit dereceye çevirir: `c × 9 / 5 + 32`. March sıcaklıkları
°C olarak tutar (`Thermometer` °C alır ve `unit="F"` ile gösterim için kendisi çevirir); bu yardımcı, Fahrenheit sayıyı
kendinin yazdığı yerler içindir: bir altyazı, bir ipucu, bir CSV dışa aktarımı, bir bildirimdeki cümle.

## Ne zaman kullanılır

- Kendi metninde, bir Thermometer'ın yanında (ya da yerine) °F rakamı göstermek.
- Fahrenheit bekleyen bir servise sıcaklık göndermek.
- Ters yön (°F → °C, March'a giren veri için): `toCelsius`.

Bir Thermometer'ın Fahrenheit göstermesi için değeri çevirme: °C bırak ve `unit="F"` yaz. Bileşen ölçeği ve göstergesi
için içeride bu aynı fonksiyonu kullanır.

## Parametreler

- `c` — °C cinsinden sıcaklık (`number`). Herhangi bir sonlu sayı.

## Dönüş değeri

Aynı sıcaklık °F cinsinden, yuvarlanmamış bir `number` olarak (`toFahrenheit(36.6)` `97.88000000000001`'dir). Gösterim için
biçimle (`Intl.NumberFormat`, `toFixed`). `NaN` verirsen `NaN` döner.

## Örnek

```tsx
import { Thermometer, toFahrenheit } from "march/data";

function OvenStatus(props: { celsius: number; useImperial: boolean }) {
  // the thermometer converts its own display; the caption is our text, so we convert it here
  const caption = () => props.useImperial
    ? `${Math.round(toFahrenheit(props.celsius))} °F`
    : `${Math.round(props.celsius)} °C`;
  return <figure>
    <Thermometer value={props.celsius} min={0} max={300} unit={props.useImperial ? "F" : "C"} />
    <figcaption>Fırın: {caption()}</figcaption>
  </figure>;
}

toFahrenheit(0);    // 32
toFahrenheit(100);  // 212
```

## Sık yapılan hatalar

- Thermometer'ın `value`'suna `toFahrenheit(c)` vermek: bileşen °C bekler, sütun çok yükseğe çıkar.
- Sıcaklık farkını çevirmek: 5 °C'lik artış 9 °F'tir, `toFahrenheit(5)` (41) değil. `farkC × 9 / 5` kullan.
- Ham sonucu göstermek: kayan nokta `97.88000000000001` verir; önce yuvarla ya da biçimle.
