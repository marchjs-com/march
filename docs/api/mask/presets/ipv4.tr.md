`ipv4()` `192.168.0.1` gibi bir IPv4 adresi için maskedir: noktalarla birleşen, 0 ile 255 arası dört sayı. Kullanıcının
imkânsız parçalar yazmasını engeller ve noktaları onun yerine koyar.

## Ne zaman kullanılır

- Cihaz, sunucu ya da izin listesi girdisi adresi alanı: **ipv4**.
- Her iki sürüm ya da v6 adres: **ipv6**. Port ya da ana makine adı: `webUrl` ya da düz `TextInput`.

## Nasıl çalışır

`0-9` ve `.` karakterlerini alan, en çok 15 karakterlik bir metin maskesidir; klavye ondalık tuşlu sayısaldır
(`inputmode="decimal"`). Yazarken üç haneden uzun ya da 255'i aşan parça, baştaki nokta ve `..` reddedilir. Parçanın
üçüncü rakamından sonra, dörtten az parça varken nokta kendiliğinden eklenir: `192168001001` →
`192.168.001.001`. Biten metin biçim denetimini geçerse alan tamamdır, aksi hâlde ileti "Enter a valid IP address".

Ham değer ile metin aynı dizgedir. Denetim baştaki sıfırlı parçaları (`192.168.01.1`) reddeder; bazı yazılımlar bunu
sekizlik okur.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { ipv4 } from "march/mask/presets";

export function Device() {
  let $ip = "";
  return (
    <Field label="Cihaz adresi" hint="192.168.0.1">
      <TextInput bind:value={$ip} mask={ipv4()} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Yalnız rakam yazıp `001` parçaları elde etmek: otomatik nokta üç hanede keser; kısa parçalar için (`10.0.0.1`)
  noktaları kendin yaz.
- Port (`:8080`) yazılabileceğini sanmak; iki nokta reddedilir.
