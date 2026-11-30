`addDevice(spec)` kendi cihazını (bir kiosk ekranı, bir araç ekranı, katalogda olmayan bir telefon) kaydeder; böylece
**DevicePreview** içeriği onun boyutunda gösterebilir ve **DevicePicker** onu "Benim" grubunda silme düğmesiyle
listeler. Cihaz bu tarayıcının `localStorage`'ında tutulur, sayfa yenilenince de yerindedir. Yeni cihazın kimliğini
döndürür; onu `device={id}` olarak verir ya da seçicinin değeri olarak saklarsın.

## Ne zaman kullanılır

- Kendi aracında kullanıcılar ekran boyutu ekleyebiliyorsa, yazdıklarıyla `addDevice`'ı çağır. DevicePicker'ın hazır
  formu tam olarak bunu yapar; yani yalnızca kendi formunu kurduğunda ya da cihazı koddan ürettiğinde gerekir.
- Hiç kaydetmek istemediğin tek seferlik bir boyut: `addDevice`'ı atla, nesneyi doğrudan DevicePreview'e ver
  (`device={{ name: "Kiosk", width: 1080, height: 1920 }}`).

## Parametreler

- `spec` — bir `DeviceSpec`. Zorunlu: `name`, `width`, `height` (CSS pikseli, dikey). İsteğe bağlı: `dpr`, `radius`,
  `kind` (`"phone"`, `"tablet"`, `"desktop"`, `"screen"`), `camera`, `touch`. Verdiğin `id` ve `own` yok sayılır,
  yerine yenisi yazılır.

## Dönüş değeri

Kimlik: `"my-"` ardından küçük harfe çevrilmiş ad; harf ve rakam dışındaki her karakter dizisi `-` olur (Türkçe harfler
korunur; sonuç boşsa `"my-cihaz"`). Bu kimlik doluysa sonuna `-2`, `-3` … eklenir. Genişlik ve yükseklik yuvarlanır ve
en az 120 px'e çekilir; `own: true` yazılır. Yeni liste **customDevices**'a ve depoda `march:devices` anahtarına
yazılır.

## Örnek

```tsx
import { addDevice, DevicePreview } from "march/ui";

// a fixed kiosk used by the shop: saved once, then shown by id
const kiosk = addDevice({ name: "Shop kiosk", width: 1080, height: 1920, kind: "screen", touch: true, radius: 0 });
// kiosk === "my-shop-kiosk"

<DevicePreview device={kiosk} controls />;
```

## Sık yapılan hatalar

- Her sayfa açılışında çağırmak: her çağrı bir kopya daha ekler (`my-shop-kiosk-2`, `-3` …). Önce
  `customDevices().some((d) => d.name === …)` ile bak ya da aldığın kimliği sakla.
- `dpr` ya da `radius`'un denetlenmesini beklemek: yalnızca genişlik ve yükseklik düzeltilir; türüne göre varsayılanı
  almak için onları hiç verme.
