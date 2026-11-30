`Altimeter`, bir uçağın üç ibreli altimetresini çizer. 0–9 numaralı tek kadranda üç ayrı hızda dönen üç ibre vardır:
uzun ibre yüzleri sayar (1.000'de bir tur), kısa ve kalın ibre binleri (10.000'de bir tur), ucu kama biçimli ince
gösterge on binleri (100.000'de bir tur). Saat 3 yönündeki küçük pencere (Kollsman penceresi) basınç ayarını yuvarlanan
rakamlarla gösterir. Sen bir irtifa verirsin; bileşen her ibrenin nereyi göstereceğini hesaplar ve 5.000 ft'lik bir
tırmanışta uzun ibre, gerçek alette olduğu gibi yayla beş tam tur döner.

## Ne zaman kullanılır

- Uçuş simülatörü, dron ya da balon telemetrisi, oyun kokpiti ya da irtifanın pilotların bildiği alet gibi görünmesi
  gereken her ekran: **Altimeter**.
- Yürüyüş ya da bisiklet panosunda kesin sayının önemli olduğu yükseklik: üç ibre yerine **StatTile** ya da
  **Odometer** daha hızlı okunur.
- Kadranda genel bir değer (hız, yük): **Gauge**. Yön: **Compass**. Yunuslama ve yatış: **AttitudeIndicator**.

## Nasıl çalışır

Altimeter, dönen 0–1000 ölçekli (`sweep={360}`, `start={0}`, `wrap`) ve üç Gauge `needles` ibreli bir Gauge'dur.
Yalnızca ibre oranlarını, basınç penceresini ve okunan metni ekler.

- İrtifa `value`'dan (canlı) okunur; `null`, `undefined` ya da sayı olmayan bir değer 0 sayılır. Yüzler ibresi
  irtifanın kendisini, binler ibresi irtifa ÷ 10'u, on binler göstergesi irtifa ÷ 100'ü alır. Ölçek döndüğü için
  12.500'de uzun ibre on iki tam turdan sonra 5'te durur.
- Her ibre değerine hareket motorunun yayıyla gider; hareketin ortasında gelen yeni irtifa, ibrelerin o anki yerinden
  devam eder. `motion={false}` ya da azaltılmış hareket ibreleri hemen değere koyar.
- Basınç penceresi Gauge'un gösterge yuvasında durur: rakamları yuvarlanan bir CountRoll ve ardından birim. `"hPa"`
  tam sayı, `"inHg"` iki ondalık gösterir; ikisinde de binlik ayırıcı yoktur.
- İçteki Gauge yardımcı teknolojilerden gizlidir; okunan irtifa kökte durur.

## Prop'lar

- `value` — `unit` cinsinden irtifa (zorunlu; canlı).
- `unit` — kadrana basılan ve okunan irtifa birimi. Varsayılan `"ft"`. Hiçbir şeyi dönüştürmez: irtifayı bu birimde
  ver.
- `pressure` — penceredeki basınç ayarı (`1013`, `29.92`); `null` ya da hiç vermemek pencereyi gizler.
- `pressureUnit` — `"hPa"` (varsayılan) ya da `"inHg"`.
- `caption` — kadrandaki metin. Varsayılan `"ALT · <birim>"`; `false` ile yok.
- `hands` — her ibrenin görünümü: `{ hundreds, thousands, tenThousands }`; her biri Gauge ibre alanlarını alır:
  `length`, `width`, `tip`, `tail`, `color`, `class`. Senin değerlerin hazır biçimlerin üstüne yazılır.
- `color` — on binler göstergesinin tema renk belirteci. Varsayılan `"warning"`.
- `size` — px cinsinden genişlik. Varsayılan 220.
- `parts` — parçaları kapat: `face`, `ticks`, `labels`, `caption`, `hundreds`, `thousands`, `tenThousands`, `window`,
  `hub`, `glass`. İbreler ve pencere `parts`'ın sonraki değişikliklerini izler; kadran parçaları bir kez okunur.
- `motion` — `false` / `"none"`: animasyon yok.
- `label` — erişilebilir ad. Varsayılan "Altimeter".
- `class` — köke eklenen sınıf.

## Örnek

```tsx
import { Altimeter } from "march/data";
import { Button } from "march/ui";

function Cockpit(props: { altitudeFt: () => number; qnh: () => number }) {
  let $metric = false;
  // the component never converts: convert the value yourself and change the unit with it
  const shown = () => ($metric ? props.altitudeFt() * 0.3048 : props.altitudeFt());
  return <section class="cockpit">
    <Altimeter
      value={shown}
      unit={() => ($metric ? "m" : "ft")}
      pressure={props.qnh}
      hands={{ hundreds: { color: "warning" } }}
      size={240}
    />
    <Button on:click={() => { $metric = !$metric; }}>{$metric ? "Show feet" : "Show metres"}</Button>
  </section>;
}
```

## Erişilebilirlik ve klavye

Kök, örneğin "Altimeter: 12,500 ft, 1013 hPa" adını taşıyan bir `role="img"`'dir. Ad saniyede en fazla dört kez
güncellenir; tırmanan bir uçak ekran okuyucuyu boğmaz ve üç ibre hiçbir zaman üç ayrı sayı olarak okunmaz. Odak almaz,
klavye etkileşimi yoktur. Azaltılmış harekette animasyon durur.

## Sık yapılan hatalar

- `unit`'i değiştirip ibrelerin dönüşmesini beklemek: `unit` yalnızca bir etikettir. `value`'yu kendin dönüştür.
- `hands.hundreds.value` vermek: ibreler yalnızca görünüm alır; değerleri her zaman `value`'dan gelir.
- Basıncı metin olarak vermek (`"1013 hPa"`): sayıyı ver ve `pressureUnit`'i ayarla.
- Pencereyi `pressure={0}` ile gizlemeye çalışmak: sıfır "0" olarak gösterilir. `null` ya da
  `parts={{ window: false }}` kullan.
