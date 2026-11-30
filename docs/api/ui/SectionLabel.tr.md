`SectionLabel`, bir panelin içindeki öğe grubunun üstündeki küçük başlıktır: komut paletinde "SON KULLANILANLAR", kenar
çubuğunda "FAVORİLER", özellik denetçisinde "TİPOGRAFİ". Küçüktür, geniş harf aralıklı büyük harflerle ve soluk metin
rengiyle çizilir; böylece öğelerle yarışmadan grubu adlandırır. İsteğe bağlı parçaları: metinden önce bir ikon, sonra
bir sayı, satırı dolduran ince bir çizgi ve sonda bir eylem alanı ("Ekle" düğmesi, "Tümünü gör" bağlantısı). Her yerde
bunu kullanmak, her menüye ve panele aynı grup başlığını verir.

## Ne zaman kullanılır

- Menü, liste, kenar çubuğu, palet ya da denetçi içindeki bir grubun başlığı: **SectionLabel**.
- Bir sayfa bölümünün ya da kartın başlığı: normal boyutta gerçek bir başlık (`<h2>`, **PanelHeader**, Card başlığı).
- Bir panelin üstünde başlık ve araçlar taşıyan çubuk: **PanelHeader**.
- Tek bir form denetiminin etiketi: **Field** (`label`'ı).

## Nasıl çalışır

`SectionLabel` bir kez çalışır ve `m-section-label` ile `m-section-label-sm` / `-md` sınıflarını taşıyan tek bir öğe
döndürür (`as` başka bir şey demedikçe `div`). İçinde sırasıyla: ikon (`.m-section-label-icon`), metin
(`.m-section-label-text`, tek satır, uzunsa üç noktayla kesilir), sayı (`.m-section-label-count`, eşit genişlikli
rakamlar), çizgi (`.m-section-label-rule`, `aria-hidden`) ve eylemler (`.m-section-label-actions`, sona itilir; içindeki
düğmeler normal görünsün diye büyük harf ve harf aralığı uygulanmaz).

- `label`, `count`, `actions`, `upper`, `size` ve `rule` erişimci / sinyal alır ve yerinde güncellenir.
- Büyük harf yalnızca CSS `text-transform`'dur; DOM'daki metin yazdığın gibi kalır.
- SectionLabel'ın tanımadığı prop'lar (`id`, `role`, `aria-*`, `data-*`, olay işleyicileri) kök öğeye geçer.
- Ortak prop `m:color` ile metin soluk gri yerine o renk belirtecini alır.

## Prop'lar

- `label` / `children` — metin. İkisi birden verilirse `label` kazanır; erişimci olabilir.
- `as` — kök öğe: `"div"` (varsayılan), `"p"`, `"span"`, `"legend"`, `"li"` ya da başlık `"h2"`–`"h6"`.
- `icon` — metinden önce ikon: `march/icons`'tan bir ikon nesnesi, emoji ya da herhangi bir düğüm. Süs amaçlıdır.
- `count` — metinden sonra sayı ya da düğüm: grubun kaç öğesi olduğu. Erişimci de olur (`count={$items.length}`).
- `actions` — satırın sonundaki içerik: küçük bir IconButton, bir bağlantı.
- `upper` — geniş harf aralıklı büyük harf, varsayılan `true`; `false` metni yazıldığı gibi bırakır.
- `size` — `"sm"` (varsayılan, menüler ve sık paneller için) ya da `"md"` (biraz büyük, ferah kenar çubukları için).
- `rule` — `true` metinden sonra satırı dolduran ince bir çizgi çizer. Varsayılan `false`.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { SectionLabel, IconButton } from "march/ui";
import { For } from "march";
import { star, plus } from "march/icons";

function FavoritesGroup(props: { items: () => { id: string; name: string }[]; add: () => void }) {
  return <section aria-labelledby="fav-label">
    {/* the label names the list for screen readers through its id */}
    <SectionLabel id="fav-label" icon={star} count={props.items().length}
      actions={<IconButton size="sm" variant="ghost" icon={plus} label="Add favorite" on:click={props.add} />}>
      Favorites
    </SectionLabel>
    <ul>
      <For each={props.items} key="id">{(it) => <li>{it().name}</li>}</For>
    </ul>
  </section>;
}

// a real heading in an inspector, written as typed, with a rule to the edge
const TypographyHeading = () => <SectionLabel as="h3" upper={false} size="md" rule>Typography</SectionLabel>;
```

## Erişilebilirlik ve klavye

Öğeyi `as` ile seç, çünkü anlamı görünüm belirlemez: etiket, kullanıcıların başlıklarla gezdiği bir bölümü başlatıyorsa
bir başlık düzeyi (`h2`–`h6`); `<fieldset>`'in ilk çocuğu olarak `legend`; bir listbox ya da menü listesindeki grup
başlığı için `role="presentation"` ile `li`; grup ona `aria-labelledby` ile işaret ediyorsa `id`'li düz bir `div`.
Ekran okuyucular metni büyük harfle değil, yazıldığı gibi okur. İkon ve çizgi süs amaçlıdır. Etiketin kendisi odak
almaz; `actions` içindeki düğmeler alır.

## Sık yapılan hatalar

- Metni büyük harfle yazmak (`"FAVORİLER"`): ekran okuyucu harf harf okuyabilir. "Favoriler" yaz, `upper` biçimlesin.
- Sayfa başlığı olarak kullanmak: bilerek küçük ve soluktur; orada bir başlık bileşeni kullan.
- `<ul role="listbox">` içinde `div` olarak bırakmak: listbox yalnızca seçenek ve grup içerebilir; orada
  `as="li" role="presentation"` kullan.
- "Diğer etiketlere" benzesin diye kendi kenar boşluğu ve harf aralığı CSS'ini yazmak: bunun yerine her yerde
  SectionLabel kullan.
