`deviceById(id)` tek bir cihazı kimliğiyle bulur: önce hazır katalogda (**DEVICES**), sonra kullanıcının kendi
cihazlarında (**customDevices**). DevicePreview, `device="pixel-8"`'i gerçek ekran boyutuna, piksel oranına, köşe
yarıçapına ve kameraya çevirmek için bunu kullanır; sen de elinde bir kimlik (seçiciden, adresten, kayıtlı ayarlardan)
varken sayılara ihtiyaç duyduğunda kullanırsın.

## Ne zaman kullanılır

- Elinde bir kimlik var ve tanımı istiyorsun: etiket için adını, açıklama için boyutunu, dokunma kararı için `kind`'ını.
- Bütün cihazlar lazımsa **allDevices()**, yenisini kaydetmek için **addDevice()**.

## Parametreler

- `id` — bir katalog anahtarı (`"iphone-15"`) ya da kendi kimliğin (`"my-kiosk"`). `null`, `undefined` ve `""` kabul
  edilir ve `undefined` verir; böylece bir seçicinin değerini doğrudan verebilirsin (DevicePicker "panele sığdır" için
  `""` kullanır).

## Dönüş değeri

`DeviceSpec` ya da o kimlikte cihaz yoksa `undefined`. Katalogdaki bir kimlik sinyali hiç okumaz; katalogda olmayan bir
kimlik `customDevices`'ı okur, bu yüzden JSX'te ya da bir türetilmiş değerde kullanıcının cihazları değişince güncellenir
(ör. **removeDevice()**'tan sonra `undefined` olur).

## Örnek

```tsx
import { deviceById, DevicePicker, DevicePreview } from "march/ui";

function Preview() {
  let $id = "iphone-15";
  const $spec = deviceById($id);
  return <div>
    <DevicePicker bind:value={$id} fit />
    {/* "" (fit the panel) has no spec: show the content without a device */}
    <p>{$spec ? `${$spec.name}: ${$spec.width} × ${$spec.height}` : "Fits the panel"}</p>
    <DevicePreview device={$id || "iphone-15"} />
  </div>;
}
```

## Sık yapılan hatalar

- Sonucu denetlemeden kullanmak: bilinmeyen kimlik varsayılan değil `undefined` verir. DevicePreview kendiliğinden
  iPhone 15'e döner; senin kodun buna kendisi karar vermeli.
- Bir tanım nesnesi vermek: yalnızca kimlik alır; elinde zaten bir tanım varsa onu doğrudan kullan.
