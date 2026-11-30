`GESTURES`, DevicePreview'in görünür parmaklarla kendi kendine oynatabildiği bütün hareketlerin salt okunur listesidir:
`"tap"`, `"double-tap"`, `"long-press"`, `"swipe-left"`, `"swipe-right"`, `"swipe-up"`, `"swipe-down"`, `"pinch-in"`,
`"pinch-out"`, `"rotate"`, `"pan-2"` (iki parmakla kaydırma), `"swipe-3-left"`, `"swipe-3-right"` ve `"swipe-3-up"`.
Her değer bir `Gesture`'dır; DevicePreview'in `ref`'e verdiği API'deki ya da bir **touchSim()**'deki `play()`'e
verebilirsin.

## Ne zaman kullanılır

- Kendi hareket menünü ya da hepsini sırayla gösteren bir tanıtımı kurarken; DevicePreview'in kumandasında aynı
  listeyle bir "Hareketler" menüsü zaten vardır.
- Dışarıdan gelen bir hareket adını (adres, betik) `play()`'i çağırmadan önce doğrulamak için.

## Nasıl çalışır

`play(g)` hareketi ekranın ortası çevresinde oynatır. Dokunuşlar basıp bırakır (ardından `click` gelir; çift dokunuş
`dblclick` de atar); uzun basma 600 ms tutar ve `contextmenu` atar. Kaydırmalar tek parmağı 380 ms'de ekranın yaklaşık
üçte biri boyunca yürütür ve altındakini kaydırır; kıstırma ve döndürme aynalanmış iki parmağı 750 ms yürütür; `pan-2`
iki parmağı yan yana yürütür; `swipe-3-*` hareketleri üç parmak kullanır ve kaydırmaz. İçerik baştan sona gerçek
dokunma ve işaretçi olayları alır. Başka bir hareket ya da sürükleme sürerken çağrılan `play()` hiçbir şey yapmaz.

## Örnek

```tsx
import { GESTURES, DevicePreview, Button, type DeviceApi } from "march/ui";

function GestureTour() {
  let device: DeviceApi | undefined;
  // each gesture after the other; play() resolves when the fingers lift
  const tour = async () => { for (const g of GESTURES) await device?.play(g); };
  return <div>
    <DevicePreview device="pixel-8" ref={(api) => { device = api; }}><Gallery /></DevicePreview>
    <Button on:click={tour}>Play every gesture</Button>
  </div>;
}
```

## Sık yapılan hatalar

- `touch={false}`'un `play()`'i durdurmasını beklemek: yalnızca fareyi yeniden fare yapar. Oynatılan bir hareket içeriğe
  yine dokunma ve işaretçi olayları gönderir.
- Öncekini beklemeden sonraki hareketi başlatmak: ikinci çağrı yok sayılır.
