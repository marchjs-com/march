`timePercent(ms, duration)`, bir zaman çizelgesindeki anı CSS yüzde metnine çevirir: `ms`'nin `duration` ms uzunluğundaki
bir cetvelde nerede durduğu. `TimeRuler` her çentiği ve oynatma başını bununla yerleştirir; cetvelin altına çizdiğin her
şey (anahtar kareler, klipler, bir izlemenin aralıkları, işaretler) aynı fonksiyonla yerleştirilince tam hizalanır.

## Ne zaman kullanılır

- Bir `TimeRuler`'ın altındaki ögeleri konumlamak ya da boyutlamak (`inset-inline-start`, `inline-size`).
- Konumun toplam sürenin bir payı olduğu her yatay zaman çubuğu (video izinde bir ilerleme işareti).
- Takvim eksenindeki tarihler için değil (bir grafiğin zaman ölçeğini ya da Gantt'ı kullan), CSS olmadan sayısal bir
  değer için de değil (doğrudan `ms / duration` kullan).

## Parametreler

- `ms` — yerleştirilecek zaman, milisaniye.
- `duration` — cetvelin kapsadığı toplam süre, milisaniye.

## Dönüş değeri

`"25%"` gibi bir metin: `ms / duration × 100`, 0…100 arasına sınırlanmış ve `%` işaretli. 0'dan önceki zamanlar `"0%"`,
sondan sonrakiler `"100%"`, 0 ya da daha küçük bir `duration` `"0%"` verir (sıfıra bölme olmaz). Sayı yuvarlanmaz, çok
ondalıklı olabilir; tarayıcılar bunu kabul eder.

## Örnek

```tsx
import { For } from "march";
import { TimeRuler, timePercent } from "march/data";

type Clip = { id: string; start: number; end: number; name: string };

function Track(props: { clips: Clip[]; duration: number; now: number }) {
  return <div class="timeline">
    <TimeRuler duration={props.duration} value={props.now} />
    <div class="lane">
      <For each={props.clips} key="id">{(clip) =>
        // start position and width share the ruler's scale
        <div class="clip" style={{
          "inset-inline-start": timePercent(clip().start, props.duration),
          "inline-size": timePercent(clip().end - clip().start, props.duration),
        }}>{clip().name}</div>
      }</For>
    </div>
  </div>;
}

timePercent(500, 2000);  // "25%"
timePercent(3000, 2000); // "100%" (clamped)
timePercent(10, 0);      // "0%"
```

## Sık yapılan hatalar

- 0'dan önce başlayan ya da sonu aşan bir genişlik için kullanmak: sonuç sınırlanır, −200 ms'de başlayan bir klip yine
  tam genişliğini alır. Zamanlar aralıktan çıkabiliyorsa önce onları kırp.
- Birimleri karıştırmak: iki argüman da TimeRuler'daki her şey gibi milisaniye olmalı.
- Sağdan sola çalışması gereken bir düzende `left` kullanmak: `inset-inline-start` cetvelle birlikte aynalanır, `left`
  aynalanmaz.
