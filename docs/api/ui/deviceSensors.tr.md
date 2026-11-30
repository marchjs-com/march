`deviceSensors(win, options?)` bir tarayıcı penceresini telefonunki gibi davrandırır: sayfa kodunun okuduğu değerleri
(`navigator.onLine`, `navigator.getBattery()`, `document.hidden` / `visibilityState`, `window.orientation`,
`devicePixelRatio`, `screen.orientation.type` / `angle`) değiştirir ve cihazın durumunu değiştirdiğinde ilgili olayları
atar (`online` / `offline`, `pagehide` / `pageshow` ile `visibilitychange`, pil yöneticisinde `levelchange` /
`chargingchange`, `deviceorientation`, `devicemotion`, `orientationchange`). **DevicePreview**'in kumandasının
arkasındaki parçadır; araç yazanlar için dışa açılmıştır.

## Ne zaman kullanılır

- Bir uygulamada `controls` ile **DevicePreview** kullan: bunu senin yerine çağırır, durumu iframe yeniden yüklense de
  korur ve düğmelerini gösterir.
- Kendi öykünücünü kuruyorsan ya da cihaz çerçevesi olmadan "çevrimdışı ol", "arka plana al", "salla" isteyen bir test
  yazıyorsan `deviceSensors`'ı doğrudan kullan.

## Parametreler

- `win` — değiştirilecek pencere: `window` ya da bir iframe'in `contentWindow`'u.
- `options.scope` — bir `CallScope`, `(stack) => boolean`: yalnızca çağrı yığını eşleşen çağrılar cihaz değerlerini
  görür; sayfanın geri kalanı gerçeklerini okur. Varsayılan: o penceredeki her çağrı.
- `options.dpr` / `options.landscape` — piksel oranını ve yönü veren işlevler.
- `options.onEvent(name, detail?)` — atılan her olayla çağrılır (bir günlük için).
- `options.state` — `online`, `battery`, `hidden`, `tilt` için kendi sinyallerin; yeniden yüklenen bir iframe durumu
  böylece korur.

## Dönüş değeri

Bir `DeviceSensors` nesnesi: `online`, `battery` (`{ level: 0–1, charging }`), `hidden` ve `tilt` (`{ alpha, beta,
gamma }`, derece) sinyalleri; birine yazmak olayını atar (ilk değer hiçbir şey atmaz). `shake(ms = 900)` 16 ms'de bir
`devicemotion` gönderir; `orient(landscape)` `orientationchange`, `screen.orientation`'ın `change` olayını ve `resize`'ı
atar; `dispose()` her şeyi durdurur ve özgün değerleri geri koyar. Kendi reaktif kökünde çalışır, bu yüzden `dispose()`'u
kendin çağırmalısın.

## Örnek

```tsx
import { deviceSensors } from "march/ui";

// a test: the sync code must pause while the app is in the background
const device = deviceSensors(window, { onEvent: (name, detail) => console.log(name, detail ?? "") });
device.hidden.set(true);    // document.hidden is true, "visibilitychange" fired
device.online.set(false);   // navigator.onLine is false, "offline" fired
device.dispose();           // the real values are back
```

## Sık yapılan hatalar

- `dispose()`'u unutmak: değişiklikler pencerede kalıcı olarak kalır.
- Gerçek bir uygulamanın ana penceresini `scope` olmadan değiştirmek: sayfanın her parçası çevrimdışı olduğuna inanır.
