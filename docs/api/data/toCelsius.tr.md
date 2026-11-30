`toCelsius(f)`, bir sıcaklığı Fahrenheit dereceden Celsius dereceye çevirir: `(f − 32) × 5 / 9`. Var olma nedeni şu:
`Thermometer`, Fahrenheit ölçek gösterirken bile `value`, `min`, `max` ve `zones` değerlerini her zaman °C olarak alır;
sana Fahrenheit veren bir sensör, bir API ya da bir kullanıcı ayarı bileşene ulaşmadan önce çevrilmelidir.

## Ne zaman kullanılır

- Fahrenheit bir okumayı `Thermometer`'a (ya da °C bekleyen herhangi bir March API'sine) vermek.
- Kullanıcılar °F girer ya da içe aktarırken sıcaklıkları tek birimde (°C) saklamak.
- Ters yön (°C → °F, kendi metnin için): `toFahrenheit`.

Yalnızca Fahrenheit *göstermek* için bu fonksiyona hiç gerek yok: °C ver ve Thermometer'a `unit="F"` yaz.

## Parametreler

- `f` — °F cinsinden sıcaklık (`number`). Herhangi bir sonlu sayı; negatif değerler sorun değildir.

## Dönüş değeri

Aynı sıcaklık °C cinsinden, yuvarlanmamış bir `number` olarak (`toCelsius(100)` `37.777…`'dir). Gösterdiğin yerde
yuvarla ya da bunu Thermometer'ın `format`'ına bırak. `NaN` verirsen `NaN` döner; fonksiyon denetim yapmaz.

## Örnek

```tsx
import { Thermometer, toCelsius } from "march/data";

// the weather API reports Fahrenheit; the thermometer works in °C
function Forecast(props: { highF: number; lowF: number }) {
  return <div class="forecast">
    <Thermometer value={toCelsius(props.highF)} unit="F" label="En yüksek" />
    <p>En düşük: {toCelsius(props.lowF).toFixed(1)} °C</p>
  </div>;
}

toCelsius(32);   // 0
toCelsius(212);  // 100
toCelsius(-40);  // -40
```

## Sık yapılan hatalar

- İki kez çevirmek: `toCelsius(f)` verip `unit="F"`'nin bir daha çevirmesini beklemek. `unit` yalnızca gösterimi
  değiştirir.
- Bir sıcaklık *farkını* (10 °F'lik artış) bu fonksiyonla çevirmek: sonuç −12,2 çıkar. Fark yalnızca katsayıyla
  çevrilir: `farkF × 5 / 9`.
- Gidip gelirken çevirmeden önce yuvarlamak: yalnızca gösterim için yuvarla, verinde ham sayıyı tut.
