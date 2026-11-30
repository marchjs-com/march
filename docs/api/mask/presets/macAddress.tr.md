`macAddress()` ağ kartının donanım adresi için maskedir: iki nokta ile ayrılmış altı onaltılı rakam çifti, örneğin
`00:1A:2B:3C:4D:5E`. İki noktalar yazarken belirir ve harfler büyür.

## Ne zaman kullanılır

- MAC adresi isteyen envanter, yönlendirici ya da cihaz yönetimi formu: **macAddress**.
- Ağ adresi (IP): **ipv4** / **ipv6**. Rastgele tanımlayıcı: **uuid**.

## Nasıl çalışır

Desen `HH:HH:HH:HH:HH:HH`'dir; `H` onaltılı bir rakamdır (`0-9`, `a-f`) ve yazılan harfler büyür. Başka karakter
reddedilir. Yapıştırılan metin, yaygın yazımlardan hangisinde olursa olsun okunmadan önce temizlenir: onaltılı rakam
olmayan her şey atılır; `00-1a-2b-3c-4d-5e`, `001a.2b3c.4d5e` ve `001a2b3c4d5e` hep `00:1A:2B:3C:4D:5E` verir. On iki
rakamla alan tamamlanır.

Ham değer iki noktasız on iki rakamdır (`"001A2B3C4D5E"`). Maske başka denetim yapmaz; yayın ya da çoklu yayın adresini
normal adresten ayırmaz.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { macAddress } from "march/mask/presets";

export function Nic() {
  let $mac = "";
  return (
    <Field label="MAC adresi" hint="00:1A:2B:3C:4D:5E">
      <TextInput bind:value={$mac} mask={macAddress()} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Saklanan ham değeri iki noktalı metinle karşılaştırmak; iki yanda aynı biçimi karşılaştır.
- IPv6 ya da kısa Bluetooth adresi için kullanmak: yalnızca altı bayt kabul edilir.
