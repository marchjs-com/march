`PREVIEW_DEVICES`, `AppPreview`'ın cihaz aracının sunduğu **varsayılan cihaz listesidir**: telefonlar, tabletler ve
masaüstü pencereleri; her biri bir `DeviceSpec` ile tanımlanır. `DevicePreview` kataloğunun (`DEVICES`) tüm girdilerinin,
katalog sırasıyla bir dizi olarak halidir.

## Ne zaman kullanılır

- `AppPreview`'a `devices` veriyorsan ve standart katalog **artı kendi** girdilerini istiyorsan: yay
  (`[...PREVIEW_DEVICES, kiosk]`).
- Yalnızca bazılarını istiyorsan: `kind`'a (`"phone"`, `"tablet"`, `"desktop"`) ya da `id`'ye göre süz.
- Hiç `devices` vermiyorsan: `AppPreview` bu listeyi kendiliğinden sunar, sabite ihtiyacın olmaz.

## Nasıl çalışır

Modül yüklenirken bir kez hesaplanan sabit bir dizidir (`Object.values(DEVICES)`); bu yüzden sonradan `addDevice` ile
eklenen cihazları içermez. Her girdinin şunları vardır:

- `id` (örneğin `"iphone-15"`, `"pixel-8"`, `"ipad"`, `"laptop-1280"`) ve `name`: `AppPreview`'ın `device` sinyalinin tuttuğu
  değer id'dir;
- `width` ve `height`: dikey konumda CSS pikseli (masaüstünde olağan yatay boyutu);
- `dpr` (cihaz piksel oranı), `radius` (ekranın köşe yarıçapı), `kind`, `camera` (çerçeveye çizilen çentik: `"island"`,
  `"punch"`, `"notch"` ya da `"none"`) ve `touch`.

Bir öğe düz nesnedir. Diziyi ya da girdilerini değiştirme: sayfadaki her önizleme onları paylaşır. Kendi listen için yeni bir
dizi kur.

## Örnek

```tsx
import { AppPreview, PREVIEW_DEVICES, type AppPreviewDevice } from "march/ui";
import { signal } from "march";

// Your own screen next to the standard devices; only phones and tablets from the catalog.
const kiosk: AppPreviewDevice = { id: "kiosk", name: "Kiosk", width: 1080, height: 1920, kind: "desktop" };
const mine = [...PREVIEW_DEVICES.filter((d) => d.kind !== "desktop"), kiosk];

function Preview() {
  const device = signal("kiosk"); // an id from the list
  return <AppPreview device={device} devices={mine} toolbar={{ device: true }}>
    <p>Hello on a kiosk</p>
  </AppPreview>;
}
```

## Sık yapılan hatalar

- Cihaz eklemek için `PREVIEW_DEVICES`'e `push` etmek: önce kopyala (`[...PREVIEW_DEVICES, x]`).
- Özel bir cihaza `id` vermemek: `device` sinyali `id` ile seçer, bu yüzden araç seçimi tutamaz.
- Yüklemeden sonra `addDevice` ile eklenen cihazların bu dizide olmasını beklemek: canlı liste için cihaz kataloğunun
  `allDevices()` işlevini kullan.
