`iconPack(id)`, bu kimliğe sahip kayıtlı ikon paketini döndürür; yoksa `undefined`. Paket, `registerIconPack`'e verdiğin
nesnedir: `id`, görünen `name`, `license`, isteğe bağlı `count`, `version`, `source`, `home`, `mode` ve ikonları bulan
`resolve(name)` fonksiyonu. Bir paketi incelemek, künyesini göstermek ya da ikonlarına güvenmeden önce paketin yüklü
olduğunu denetlemek için kullan.

## Ne zaman kullanılır

- Hakkında penceresinde "İkonlar: Lucide, ISC lisansı" göstermek: `name` ve `license`'ı paketten oku.
- Bir paketin var olup olmadığını sınamak (`if (!iconPack("lucide")) …`) ve kaydetmek ya da başka pakete düşmek.
- `"paket:ad"` metni olmadan ikonu doğrudan bir paketin `resolve`'undan almak.
- Tüm paketleri listelemek için **iconPacks**; ikon almak için **icon** ya da **loadIcon** kullan.

## Nasıl çalışır

`registerIconPack`'in doldurduğu kayıt defterinde (kimlikle anahtarlanan bir `Map`) düz bir aramadır. Reaktif değildir:
çağırdığın andaki kayıtlıyı döndürür ve sonradan bir paket kaydedilince güncelleme tetiklemez. March seti her zaman
`"march"` kimliğiyle kayıtlıdır. Kullanımdaki bir kimlikle paket kaydetmek öncekini değiştirir.

## Parametreler

- `id` — adlarda yazıldığı gibi paket öneki (`"lucide"`, `"tabler"`, `"march"`).

## Dönüş değeri

`IconPack` nesnesi ya da `undefined`. Alanları: `id`, `name`, `license` (MIT, ISC gibi SPDX kimliği) ve isteğe bağlı
`viewBox`, `mode` (`"stroke"` ya da `"fill"`), `count`, `version`, `source`, `home`; ayrıca `IconDef`, `undefined` ya da
bunlardan birinin sözünü döndüren `resolve(name)`.

## Örnek

```ts
import { iconPack, registerIconPack } from "march/icons/packs";
import lucide from "march/icons/lucide/pack";

registerIconPack(lucide);

const pack = iconPack("lucide");
if (pack) {
  console.log(`${pack.name} ${pack.version ?? ""} (${pack.license}), ${pack.count ?? "?"} icons`);
  console.log(pack.home);
  const user = await pack.resolve("user"); // an IconDef, or undefined if the name does not exist
}

iconPack("nope"); // undefined
```

## Sık yapılan hatalar

- Sonucu `undefined` denetimi yapmadan kullanmak.
- Reaktif kapsamda okuyup sonradan paket kaydedilince güncellenmesini beklemek: güncellenmez; reaktif ikon için `icon()`
  kullan.
- `pack.resolve`'u bekletmeden çizmek: söz dönebilir.
