`webUrl()` web adresi alanı için bir maskedir. Boşlukları dışarıda tutar ve metin bitince, gerçek görünümlü bir ana
makineyle tam bir `http` ya da `https` adresi olup olmadığını denetler. Kullanıcı için `https://` eklemez.

## Ne zaman kullanılır

- Profil ya da ayar formundaki "web sitesi" ya da "bağlantı" alanı: **webUrl**.
- Denetimsiz yalnızca klavye ipucu: `TextInput type="url"`.
- Tek başına denetim: `march/mask/validators`'taki `url`.

## Nasıl çalışır

Bir metin maskesidir: boşluk dışındaki her karakter, URL klavyesi (`inputmode="url"`) ve `url` otomatik doldurma ipucu.
Metin bitince `url()` ile aynı denetimden geçer: bir şema ile, `https://` ya da `http://` ile başlamalıdır (yalnız
`example.com` geçerli değildir); ana makine bir nokta ve en az iki harfle bitmeli (`example.com`, `bücher.de`) ya da
`localhost` veya `192.168.0.5` gibi v4 adres olmalıdır. Port, yol ve sorgu olabilir. Aksi hâlde ileti "Enter a valid web
address" olur.

`{ https: true }` ile `http://` adresi de reddedilir; bağlantısı sonradan sayfanda yüklenecek alan için uygundur.

Ham değer yazıldığı gibi metindir; şema eklenmez, sondaki eğik çizgiye dokunulmaz. `example.com` kabul etmek
istiyorsan şemayı denetimden ve kaydetmeden önce kendin ekle.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { webUrl } from "march/mask/presets";

export function Links() {
  let $site = "";
  return (
    <Field label="Web sitesi" hint="https://example.com">
      <TextInput bind:value={$site} mask={webUrl({ https: true })} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- `example.com` yazıp neden geçersiz olduğunu merak etmek: şema zorunludur.
- Denetlenen değeri güvenilir bağlantı saymak; geçerli biçim her yere işaret edebilir, bağlantıda `rel="noopener"` tut.
