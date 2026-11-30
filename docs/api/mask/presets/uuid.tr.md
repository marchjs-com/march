`uuid()` UUID (evrensel benzersiz tanımlayıcı) için maskedir; `8-4-4-4-12` yazılan 36 karakterlik kimlik, örneğin
`123e4567-e89b-12d3-a456-426614174000`. Tireler kendiliğinden belirir, yalnızca onaltılı rakamlar alınır.

## Ne zaman kullanılır

- Birinin veri tabanından, API'den ya da günlükten bir kimliği yapıştırdığı ya da yazdığı alan: **uuid**.
- Kimlik üretmek: `crypto.randomUUID()`; maske giriş içindir.

## Nasıl çalışır

Desen `hhhhhhhh-hhhh-hhhh-hhhh-hhhhhhhhhhhh`'dir; `h` onaltılı rakamdır (`0-9`, `a-f`) ve yazılan büyük harfler küçüğe
çevrilir. Tireler sabit karakterdir: tireli, tiresiz ya da büyük harfli yapıştırılan kimlik aynı okunur. 32 rakamdan sonra
alan tamamdır. Ham değer tiresiz 32 rakamdır; maskeli değer olağan tireli biçimi verir. İpucu
`xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` biçimidir.

Denetim yoktur: maske sürüm ve varyant hanelerini sınamaz; herhangi 32 onaltılı rakam tam bir UUID olur. Hepsi sıfır olan
boş kimlik de geçer.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { uuid } from "march/mask/presets";

export function Lookup({ open }: { open: (id: string) => void }) {
  let $id = "";
  return (
    <Field label="Sipariş kimliği">
      <TextInput
        bind:value={$id}
        mask={uuid()}
        maskValue="masked" /* the dashed form is what the API expects */
        onComplete={(s) => open(s.text)}
      />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Ham değeri (tiresiz) tireli kimlik bekleyen API'ye göndermek; `maskValue="masked"` kullan.
- Tam değerin gerçek UUID v4 olduğunu varsaymak; sürüm denetlenmez.
