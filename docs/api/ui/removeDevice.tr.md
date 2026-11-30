`removeDevice(id)` kullanıcının kendi cihazlarından birini siler: **addDevice()** ile ya da DevicePicker'ın "Kendi
cihazın" formuyla yapılanlardan. Kısalan listeyi **customDevices**'a ve bu tarayıcının deposuna yazar; böylece cihazları
okuyan her seçici ve liste onu hemen bırakır. **DEVICES**'taki hazır cihazlar silinemez: işlev yalnızca kullanıcının
kendi listesine bakar.

## Ne zaman kullanılır

- Kendi "cihazları yönet" ekranını kuruyorsan ve bir silme eylemine ihtiyacın varsa. DevicePicker kendi cihazlarda
  zaten bir silme düğmesi gösterir ve bunu senin yerine çağırır; silinen cihaz seçiliyse seçimi de temizler.
- Hazır bir cihazı seçiciden gizlemek: bunun yerine DevicePicker'ın `devices` prop'una süzülmüş bir liste ver.

## Parametreler

- `id` — cihazın kimliği (`"my-…"`). Listede olmayan bir kimlik hiçbir şeyi değiştirmez (aynı liste yeniden kaydedilir).

## Dönüş değeri

Yok. Yeni listeyi görmek için **customDevices**'ı ya da **allDevices()**'ı oku.

## Örnek

```tsx
import { customDevices, removeDevice, Button } from "march/ui";

function ClearMyDevices() {
  // a plain loop is fine here: each call saves the list once
  const clear = () => { for (const d of customDevices.peek()) removeDevice(d.id ?? ""); };
  return <Button variant="danger" disabled={customDevices().length === 0} on:click={clear}>
    Remove all my devices
  </Button>;
}
```

## Sık yapılan hatalar

- Bir DevicePreview'in gösterdiği cihazı, onun `device` değerini değiştirmeden silmek: `deviceById` artık bir şey
  bulamaz ve önizleme iPhone 15'e döner. Önce önizlemeyi başka bir kimliğe (ya da `fit` açık bir seçiciyle `""`'ye)
  geçir.
- Geri alma beklemek: tanım depodan gider; gerekiyorsa bir kopyasını tut ve yeniden `addDevice` çağır (yeni bir kimlik
  alır).
