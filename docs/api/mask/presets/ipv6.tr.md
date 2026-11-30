`ipv6()` `2001:db8::1` gibi bir IPv6 adresi için maskedir. Adresler iki nokta ile ayrılmış uzun onaltılı gruplardır;
maske geri kalan her şeyi dışarıda tutar ve harfleri küçük yazar.

## Ne zaman kullanılır

- v6 adres alanı: **ipv6**. Noktalı v4 adres için: **ipv4**.
- Tek başına denetim: `march/mask/validators`'taki `ipv6`.

## Nasıl çalışır

Bir metin maskesidir: rakamlar, `a-f` harfleri (büyük yazılan küçüğe döner), iki nokta ve nokta, en çok 45 karakter.
Maske nokta eklemez, iki noktaları kullanıcı yazar; grup biçimlemez. Metin bitince denetlenir: `::` en çok bir kez
geçer, her grup bir ila dört onaltılı rakamdır, `::` yoksa tam sekiz grup, varsa daha az olmalıdır. v4 parçayla biten
adres (`::ffff:192.168.0.1`) geçerlidir ve iki grup sayılır. Geçmeyen metin "Enter a valid IP address" verir.

Ham değer yazıldığı gibi metindir. Maske adresi kısaltmaz ya da açmaz; `2001:0db8::1` ile `2001:db8::1` aynı adres
olsa da farklı dizgelerdir.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { ipv6 } from "march/mask/presets";

export function Host() {
  let $ip = "";
  return (
    <Field label="IPv6 adresi" hint="2001:db8::1">
      <TextInput bind:value={$ip} mask={ipv6()} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- İki adresi metin olarak karşılaştırmak; önce normalleştir.
- Bölge (`%eth0`) ya da önek uzunluğunun (`/64`) yazılabileceğini sanmak; bu karakterler reddedilir.
