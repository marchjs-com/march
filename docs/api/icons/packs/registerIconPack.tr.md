`registerIconPack(pack)`, March'a bir ikon seti ekler; böylece `icon("id:ad")`, `<Icon name="id:ad">` ve loadIcon onun
ikonlarını bulabilir. Paket küçük bir nesnedir: `id` (adlardaki önek), `name`, `license` ve ikonu (ya da sözünü)
döndüren `resolve(name)` fonksiyonu. Paketi yeniden kaldıran bir fonksiyon döndürür.

## Ne zaman kullanılır

- March'ın açık kaynak setten ürettiği paketi kullanırken (`march icons add lucide`): varsayılan dışa aktarmayı başlangıçta
  bir kez kaydet (`registerIconPack(lucide)`).
- Kendi ikon setin ya da sunucundan çektiğin ikonlar: nesneyi kendin yaz.
- Yalnızca sabit, bilinen ikonlar: paketleri atla, tek tek içe aktar (`import { user } from "march/icons/lucide"`); bunun
  için kayıt gerekmez.

## Nasıl çalışır

Paket `id` ile saklanır ve aynı kimlikli paketin yerini alır. Aynı kimlik için henüz çözülmemiş (yükleniyor ya da
bulunamadı) ikonlar unutulur ve yeniden sorulur, bir sinyal artırılır: kayıtsız paketi bekleyen her `icon()`, örneğin
kayıttan önce çizilmiş bir `<Icon name="lucide:user">`, bunu fark eder ve kendiliğinden dolar; yani kayıt sırası fark
etmez. Zaten çözülmüş ikonlar önbellekte kalır. Dönen fonksiyon paketi yalnızca aynı nesne hâlâ o kimliğin kayıtlısıysa
kaldırır (böylece sonradan yapılan bir değişiklik eski bir temizlikle silinmez). Paketi kaldırmak önbellekteki
ikonlarını da düşürür: ondan çizilmiş ikonlar boşalır ve aynı kimlikli bir paket sonra kaydedilirse `icon()` yeniden sorar.

`IconPack` şekli: `id`, `name`, `license` (SPDX kimliği), isteğe bağlı `viewBox`, `mode` (`"stroke"` ya da `"fill"`),
`count`, `version`, `source`, `home` (bilgi amaçlı) ve `resolve(name)`.

## Parametreler

- `pack` — `IconPack` nesnesi. `resolve(name)` adı setteki yazımıyla alır (`"arrow-left"`); `IconDef`, `undefined` (böyle
  ikon yok) ya da bunlardan birinin sözünü döndürebilir; tembel yüklenen setler için.

## Dönüş değeri

`() => void`: paketin kaydını siler.

## Örnek

```tsx
import { registerIconPack, Icon, packIcon } from "march/icons/packs";
import lucide from "march/icons/lucide/pack";

// a generated pack: one line
registerIconPack(lucide);

// your own pack: icons fetched from the server on first use
const remote = registerIconPack({
  id: "brand",
  name: "Marka ikonları",
  license: "Proprietary",
  async resolve(name) {
    const res = await fetch(`/icons/${name}.json`);   // { "d": ["M…", …] }
    return res.ok ? packIcon(name, (await res.json()).d) : undefined;
  },
});

const demo = () => <Icon name="brand:logo" size="xl" label="Logomuz" />;

// later, e.g. on sign-out
remote();
```

## Sık yapılan hatalar

- Çok kez çizilen bir bileşenin içinde kaydetmek: başlangıçta bir kez kaydet.
- Bilinmeyen adlarda hata fırlatan `resolve`: bunun yerine `undefined` döndür.
- Kaldırılmış paketin çizilmiş ikonlarının ekranda kalmasını beklemek: paketin önbellekteki ikonları onunla düşer, ikonlar
  boşalır. Paketi yalnız ikonların gitmesini istiyorsan kaldırın.
- Var olan bir kimlikle (`"march"`) çakışmak: o setin aramasının yerini alır.
