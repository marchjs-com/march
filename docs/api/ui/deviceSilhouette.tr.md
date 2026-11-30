`deviceSilhouette(spec, landscape?)` bir cihazın küçük bir resmini çizer: cihazın gerçek oranlarında, köşeleri ekran
yarıçapını izleyen ve `kind`'ına göre telefon, tablet, masaüstü ya da ekran gibi biçimlenen bir kutu. **DevicePicker**
her cihaz satırının başına bir tane koyar; sen de bir cihazın adını andığın ve şeklinin bir bakışta tanınmasını
istediğin her yerde kullanabilirsin (durum çubuğundaki bir öğe, son kullanılan cihazlar listesi, bir sekme).

## Ne zaman kullanılır

- Kendi listelerinde ya da düğmelerinde bir cihaz adının yanında.
- Cihaz seçtirmek için bütün **DevicePicker**'ı, içeriği cihazda göstermek için **DevicePreview**'i kullan.

## Parametreler

- `spec` — bir `DeviceSpec` (**DEVICES**'tan, **deviceById()**'den ya da kendi nesnen). `width`, `height`, `radius` ve
  `kind` kullanılır.
- `landscape` — `true` genişlik ile yüksekliği yer değiştirir ve `is-landscape` ekler. Varsayılan `false`.

## Dönüş değeri

`aria-hidden="true"` taşıyan bir `<span class="m-dpick-shape is-<kind>">`. Uzun kenarı 30 px'tir; kısa kenar orana
uyar ama 8 px'in altına inmez; köşe yarıçapı cihazınkinden küçültülür ve en çok 6 px olur. Ölçüler `--w`, `--h` ve `--r`
CSS değişkenlerine yazılır. Bir kez çizilir: değişen bir cihazı ya da yönü izlemek için onu reaktif bir ifadenin içinde
çağır, böylece yenisi eskisinin yerini alır. Stiller DevicePicker'ın CSS'iyle gelir; `march/ui`'dan içe aktardığında
yüklenir.

## Örnek

```tsx
import { deviceSilhouette, deviceById, Button } from "march/ui";

function CurrentDevice(props: { id: string; landscape: boolean; onOpen: () => void }) {
  return <Button variant="ghost" on:click={props.onOpen}
    icon={() => { const d = deviceById(props.id); return d ? deviceSilhouette(d, props.landscape) : null; }}>
    {deviceById(props.id)?.name ?? "Fit the panel"}
  </Button>;
}
```

## Sık yapılan hatalar

- Ekran okuyucunun onu okumasını beklemek: süslemedir. Cihazın adını her zaman yanında metin olarak tut.
- Boyutunu CSS'te `width` / `height` ile ayarlamak: bunun yerine `--w` / `--h`'yi değiştir ya da üst öğeyi ölçekle.
