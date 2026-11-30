`AttitudeIndicator`, her kokpitin ortasındaki yapay ufku çizer. Mavi gök ile kahverengi yer bir ufuk çizgisinde
buluşur; çizgi yatışla (`roll`) eğilir, yunuslamayla (`pitch`) yukarı aşağı kayar. Yunuslama merdiveni her 5° ve 10°'yi
işaretler, kenardaki yatış ölçeği 10, 20, 30, 45 ve 60°'yi gösterir, kenardaki küçük işaretçi yatışı izler ve ortadaki
sabit uçak simgesi yerinde durur; böylece uçağın ufka göre duruşunu görürsün. Sen derece cinsinden iki sayı verirsin;
gerisini bileşen çizer ve canlandırır.

## Ne zaman kullanılır

- Uçuş simülatörü, dron ya da robot telemetrisi, oyun HUD'u ya da cihaz yönelim olaylarından gelen telefon eğimi:
  **AttitudeIndicator**.
- Tek bir açı (yön, rüzgâr yönü): **Compass**. İrtifa: **Altimeter**. Kadranda başka bir değer: **Gauge**.
- İnsanların kesin yunuslama ve yatış sayılarına ihtiyacı varsa (kayıtlar, kalibrasyon) bunları metin olarak da göster:
  alet bir bakışta okumak içindir.

## Nasıl çalışır

Gövde, çerçeve, cam ve yatış ölçeği; 0'ı üstte olan tam daire ölçekli bir Gauge'dur
(`min={-180} max={180} sweep={360} start={-180}`), çentikleri yalnızca yatış işaretlerindedir ve tepe işareti gök
işaretçisi olarak kullanılır. Ufuk kartı (gök, yer, ufuk çizgisi, yunuslama merdiveni) ve uçak simgesi, Gauge'un
yüzüne `inlay` ile çizilen bir SVG'dir.

- `pitch` −90…90'a, `roll` −180…180'e sıkıştırılır; `null` ya da sayı olmayan değer 0 sayılır.
- Kart merkez çevresinde `-roll` kadar döndürülür ve `pitch × (88 / range)` viewBox birimi kaydırılır; böylece
  `range` derecelik yunuslama kenara ulaşır.
- Yunuslama ve yatış, hareket motorunda cayro benzeri bir yayla izlenir; hareketin ortasında gelen yeni değer yeniden
  hedeflenir. `motion={false}` ya da azaltılmış hareket ufku hemen yerine koyar.
- Yaylar bileşenin sahibine bağlıdır; bileşen kaldırılınca durur.

## Prop'lar

- `pitch` — derece, pozitif burun yukarı (zorunlu; canlı).
- `roll` — derece cinsinden yatış, pozitif sağ kanat aşağı (zorunlu; canlı).
- `range` — ufuktan kenara kadar yunuslama derecesi; merdivenin ölçeğini belirler. Varsayılan 40, 10–90'a sıkıştırılır.
- `colors` — `{ sky, ground }` tema renk belirteçleri. Varsayılan `{ sky: "info", ground: "brand-orange" }`. Canlı.
- `color` — uçak simgesinin tema renk belirteci. Varsayılan `"warning"`.
- `size` — px cinsinden genişlik. Varsayılan 220.
- `parts` — parçaları kapat: `face`, `ladder`, `labels` (merdiven sayıları), `rollScale`, `pointer`, `aircraft`,
  `glass`. Bir kez okunur.
- `motion` — `false` / `"none"`: animasyon yok.
- `label` — erişilebilir ad. Varsayılan "Attitude".
- `class` — köke (`m-att`) eklenen sınıf.

## Örnek

```tsx
import { AttitudeIndicator } from "march/data";
import { onCleanup } from "march";

function TiltView() {
  let $pitch = 0;
  let $roll = 0;
  // a phone's tilt: beta is front / back, gamma is left / right
  const onTilt = (e: DeviceOrientationEvent) => {
    $pitch = -(e.beta ?? 0);
    $roll = e.gamma ?? 0;
  };
  window.addEventListener("deviceorientation", onTilt);
  onCleanup(() => window.removeEventListener("deviceorientation", onTilt));

  return <AttitudeIndicator pitch={$pitch} roll={$roll} range={30} label="Phone tilt" />;
}
```

## Erişilebilirlik ve klavye

Kök, örneğin "Attitude: pitch 5° up, bank 10° right" (sıfırda "level") adını taşıyan bir `role="img"`'dir ve saniyede
en fazla dört kez güncellenir; çizimin kendisi ekran okuyuculardan gizlidir. Odak almaz, klavye etkileşimi yoktur.
Azaltılmış harekette ufuk yaysız hareket eder.

## Sık yapılan hatalar

- İşaretleri ters çevirmek: pozitif `roll` sağ kanadın aşağıda olmasıdır, bu yüzden ekranda ufuk ters yöne eğilir.
  Veri kaynağının işaret kuralını kontrol et.
- Radyan vermek: iki değer de derecedir.
- `color`'ın gök işaretçisini boyamasını beklemek: uçak simgesini boyar; işaretçi temanın uyarı rengini kullanır.
- `parts`'ın yerleştikten sonra değişmesini beklemek: bir kez okunur.
