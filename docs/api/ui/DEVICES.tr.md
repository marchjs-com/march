`DEVICES`, **DevicePreview** ve **DevicePicker**'ın kullandığı hazır cihaz kataloğudur: anahtarları kısa bir kimlik
(`"iphone-15"`, `"pixel-8"`, `"ipad-pro-11"`, `"desktop-1920"`, `"kiosk"` …), değerleri `DeviceSpec` kayıtları olan
bir nesne. Yaklaşık 35 kayıt güncel iPhone'ları, Pixel'leri, Galaxy telefonları (Z Flip ve Z Fold'un katlı ve açık
hâli dahil), Xiaomi, OnePlus ve Nothing telefonlarını, iPad ve Android tabletleri, 1280 × 800'den 4K'ya dizüstü ve
masaüstü ekranları ve dikey bir kiosku kapsar.

## Ne zaman kullanılır

- Bir cihazın gerçek ölçülerine ihtiyacın olduğunda oku: kendi menünde kimlikleri listelemek, bir ekran görüntüsünü
  boyutlamak ya da adın yanında "390 × 844 · 3x" göstermek için.
- DevicePreview'e cihaz vermek için genelde `DEVICES`'a dokunmazsın: `device="iphone-15"` kimliği kendisi bulur.
- "Katalog artı kullanıcının yaptığı cihazlar" için **allDevices()**, ikisinden biri olabilecek tek bir kimlik için
  **deviceById()** kullan. `DEVICES` yalnızca hazır olanları tutar.

## Nasıl çalışır

Her `DeviceSpec` şunları taşır: `id` (anahtar, yüklenirken doldurulur), `name`, CSS pikseliyle **dikey** `width` ve
`height` (masaüstünde alışılmış yatay boyutu), `dpr` (piksel oranı), `radius` (ekran köşe yarıçapı, px), `kind`
(`"phone"`, `"tablet"`, `"desktop"` ya da `"screen"`) ve `camera` (`"island"`, `"punch"`, `"notch"` ya da `"none"`).
Masaüstleri `touch: false`, kiosk `touch: true` yazar; telefon ve tabletler türleri gereği dokunmatik sayılır. Düz bir
nesnedir, sinyal değildir: değiştirirsen hiçbir şey yeniden çizilmez.

## Örnek

```tsx
import { DEVICES, DevicePreview } from "march/ui";

// the built-in phones, with their real size
const phones = Object.values(DEVICES).filter((d) => d.kind === "phone");

function PhoneSizes() {
  return <ul>
    {phones.map((d) => <li>{d.name}: {d.width} × {d.height} @ {d.dpr}x</li>)}
  </ul>;
}

// the same spec can be passed directly instead of its id
<DevicePreview device={DEVICES["galaxy-s24"]} />;
```

## Sık yapılan hatalar

- `DEVICES`'a yazarak kendi cihazını eklemek: kaydedilmez ve DevicePicker'ın "Benim" grubu onu görmez. **addDevice()**
  kullan.
- Yatay için `width` ile `height`'ı yer değiştirmek: dikey boyutu koru, DevicePreview'de `landscape` ver.
