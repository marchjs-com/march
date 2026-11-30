`allDevices()` önizleme araçlarının bildiği bütün cihazları döndürür: önce hazır katalog (**DEVICES**, kendi sırasıyla:
telefonlar, tabletler, masaüstleri, kiosk), sonra **customDevices**'taki kullanıcının kendi cihazları. `devices` prop'u
verilmediğinde DevicePicker'ın listelediği şey budur; kendi cihaz menün için de doğal kaynaktır.

## Ne zaman kullanılır

- Kullanıcının kaydettikleri dahil bütün cihazlar üzerinde bir liste, seçim kutusu ya da arama.
- Yalnızca hazır olanlar: `Object.values(DEVICES)`. Yalnızca kullanıcınınkiler: `customDevices()`. Tek bir kimlik:
  **deviceById()**.

## Dönüş değeri

Her çağrıda yeni bir `DeviceSpec` dizisi. `customDevices` sinyalini çağırdığı için JSX'in, bir türetilmiş değerin ya da
bir etkinin içindeki çağrı izlenir: kullanıcı bir cihaz ekleyince ya da silince o kod yeniden çalışır ve yeni listeyi
alır. Bunların dışında (modül düzeyinde) çağırırsan hiç güncellenmeyen bir anlık görüntü alırsın.

## Örnek

```tsx
import { allDevices, DevicePreview, Select } from "march/ui";

function PreviewWithSelect() {
  let $id = "iphone-15";
  // a function: read again when the user's own devices change
  const options = () => allDevices().map((d) => ({ value: d.id ?? "", label: `${d.name} · ${d.width} × ${d.height}` }));
  return <div>
    <Select aria-label="Device" placeholder={false} options={options} bind:value={$id} />
    <DevicePreview device={$id} />
  </div>;
}
```

## Sık yapılan hatalar

- Sonucu modül düzeyinde düz bir `const`'a koyup yeni cihazların görünmesini beklemek: kullanıldığı yerde ya da
  yukarıdaki gibi bir işleve sar (hiçbir `$` sinyali okumayan bir `const $x = …` türetilmiş değer değil, düz bir
  sinyaldir).
- Dizi sırasını kimlik gibi kullanmak: sıra kataloğunkidir ve yeni cihazlar sona eklenir; her zaman `id` ile anahtarla.
