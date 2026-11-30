`customDevices`, kullanıcının bu tarayıcı için yaptığı cihazları tutan bir sinyaldir: `own: true` taşıyan ve kimliği
`"my-"` ile başlayan `DeviceSpec` dizisi. **addDevice()** ve **removeDevice()** ona yazar, DevicePicker'ın "Kendi
cihazın" formu `addDevice`'ı çağırır, **allDevices()** / **deviceById()** onu okur; böylece cihaz gösteren her liste
bir cihaz eklenince ya da silinince güncellenir.

## Ne zaman kullanılır

- Yalnızca kullanıcının kendi cihazlarını göstermek ya da saymak için oku (`customDevices().length`).
- Olağan işte `customDevices.set()`'i kendin çağırma: `addDevice` boyutu da düzeltir, benzersiz kimlik üretir ve
  depoya kaydeder; tek başına `set` listeyi yalnızca sayfa yenilenene kadar değiştirir.
- Katalog ile birlikte bu cihazlar için **allDevices()** kullan.

## Nasıl çalışır

Modül yüklenirken `localStorage`'daki `march:devices` anahtarını okur (bozuk ya da eksik değer `[]` verir). Sıradan bir
March sinyalidir: JSX'te, bir türetilmiş değerde ya da etkide çağırırsan (`customDevices()`) liste değişince o kod
yeniden çalışır. `addDevice` / `removeDevice` diziyi yerinde değiştirmez, yenisiyle değiştirir ve depoya geri yazar.
Depo, kaynak (origin) ve tarayıcı başınadır: başka bir sekme yeni listeyi ancak yenilenince görür; depo engelliyse
(gizli pencere) liste yalnızca bellekte kalır.

## Örnek

```tsx
import { customDevices, removeDevice, IconButton } from "march/ui";
import { For } from "march";
import { x } from "march/icons";

function MyDevices() {
  return <ul>
    {/* the row list follows the signal: adding or removing a device redraws only that row */}
    <For each={customDevices} key="id">{(d) =>
      <li>{d().name} ({d().width} × {d().height})
        <IconButton icon={x} label={`Remove ${d().name}`} on:click={() => removeDevice(d().id ?? "")} /></li>}
    </For>
  </ul>;
}
```

## Sık yapılan hatalar

- Diziye eleman itmek (`customDevices().push(spec)`): sinyal değişmez, hiçbir şey güncellenmez, kaydedilmez.
- Cihazları başka bir bilgisayarda ya da tarayıcıda beklemek: yalnızca bu tarayıcının deposunda yaşarlar.
