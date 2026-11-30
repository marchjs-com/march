`IconPicker` kişinin bir ikon seçmesini sağlar — bir menü öğesi, bir kategori, bir kısayol, bir pano kutusu için.
Küçük bir düğme seçili ikonu ve adını gösterir; tıklanınca arama alanı, süzgeç chip'leri (oklar, dosyalar, medya…) ve
bir ikon ızgarası olan bir panel açılır. Birini seçmek paneli kapatır ve sana ikonun **adını** (`"plus"`) verir: bir
veritabanında saklayabileceğin düz bir metin; sonra `march/icons/catalog`'daki `ICONS[name]` ile yeniden ikona
çevirirsin. Ek ikon setleri (Lucide, Tabler, kendi setin) de sunulabilir; yalnızca biri onları açınca yüklenirler.

## Ne zaman kullanılır

- Bir şeyin hangi ikonu göstereceğine kullanıcı karar veriyorsa: **IconPicker**.
- İkonu geliştirici olarak sen kodda seçiyorsan: `march/icons`'tan içe aktar; seçiciye gerek yok.
- Birkaç sabit simge arasından seçim (üç durum ikonu): `icon`'lu seçeneklerle **Segmented** ya da **RadioGroup** daha
  hızlı taranır.
- İkon yerine renk: **ColorInput** ya da **Swatch**.

## Nasıl çalışır

Bileşen bir kez çalışır. Varsayılan olarak tetikleyicisi geçerli ikon ve adı olan bir `Dropdown` çizer; `inline` ile
panelin kendisini sayfaya koyar. Panelde bir `SearchBox`, süzgeç `Chip`'leri ve seçili olanda `aria-pressed` taşıyan
`IconButton`'lardan oluşan bir ızgara vardır.

- **Değer.** `value` bir sinyal (okunur ve yazılır: iki yönlü), düz bir değer ya da erişimci (yalnız okunur: geri
  yazmayı `onChange` içinde sen yaparsın) olabilir ya da hiç verilmeyebilir (seçici kendi durumunu tutar). `null` adı
  "ikon yok" demektir.
- **Arama** ikonun dışa aktarım adında, sözcüklere bölünmüş adında (`arrowLeft` → "arrow left") ve tanımın kendi
  adında, büyük/küçük harfe bakmadan eşleşir.
- **Süzgeçler.** `groups` (varsayılan `ICON_GROUPS`) chip'lerdir; birkaçı birden açık olabilir, ikon herhangi birine
  uyarsa görünür.
- **Paketler.** Her `IconPickerPack` (`{ id, label, count?, load }`) ızgaranın üstünde bir set chip'i olur. `load()`,
  set ilk seçildiğinde (ya da değer onu adlandırdığında) sayfa başına bir kez çalışır ve tüm seçiciler onu paylaşır.
  Paketten gelen değer `"id:name"`'dir (`"lucide:arrow-left"`). Birkaç set birden açık olabilir; sonuncusu kapatılamaz. `load()` başarısız olursa
  ızgara yükleme durumunda kalmak yerine "Icons could not be loaded" (çevrilir) der ve o set sayfada yeniden denenmez.
- **Sayfalama.** Izgara `pageSize` kadar ikon (240) çizer, sonuna yaklaşınca bir sonraki sayfayı ekler; binlerce
  ikonlu setler de hızlı kalır. Yeni bir arama, süzgeç ya da set ilk sayfadan başlar.

## Prop'lar

- `value` / `bind:value` — `string | null`, bir sinyal ya da erişimci; seçili ikonun adı. `setValue` (`bind:`'ın
  geçirdiği) yeni adla çağrılır.
- `onChange` — `(name | null) => void`, her seçimden sonra çağrılır.
- `icons` — `{ [name]: IconDef }`, temel set (varsayılan: tüm yerleşik ikonlar).
- `packs` — `IconPickerPack[]`, istenince yüklenen ek setler.
- `setLabel` — set chip'lerinde temel setin adı (varsayılan `"March"`).
- `groups` — `IconGroup[]` ya da `false` (chip yok); varsayılan `ICON_GROUPS`.
- `pageSize` — sayfa başına çizilen ikon (varsayılan `240`).
- `none` — `false`, ızgaranın başındaki "No icon" seçeneğini kaldırır (varsayılan görünür).
- `inline` — `true` paneli bir düğmenin arkası yerine sayfaya koyar.
- `label` — düğmenin ve panelin erişilebilir adı (varsayılan "Icon"); düğme "Icon: arrow left" diye okunur.
- `placeholder` — aramanın yer tutucusu (varsayılan "Search icons").
- `size` — düğme, `"sm"` (varsayılan) ya da `"md"`.
- `class` — düğmeye, `inline` ise panele.

## Olaylar

Bir seçimden sonra `onChange(name)` ("No icon" için `null`). `value` bir sinyalse o da yazılır.

## Örnek

```tsx
import { IconPicker } from "march/ui";
import { Icon } from "march/icons";
import { ICONS } from "march/icons/catalog";

const packs = [{
  id: "lucide", label: "Lucide", count: 1500,
  // loaded the first time someone opens the Lucide chip
  load: () => import("march/icons/lucide").then((m) => Object.fromEntries(Object.values(m).map((d) => [d.name, d]))),
}];

function CategoryRow(props: { category: { name: string; icon: string | null }; save: (icon: string | null) => void }) {
  let $icon = props.category.icon;
  return <div class="row">
    {/* the stored name turns back into an icon (built-in set) */}
    {$icon && ICONS[$icon] ? <Icon of={ICONS[$icon]} /> : null}
    <span>{props.category.name}</span>
    <IconPicker bind:value={$icon} packs={packs} label="Category icon"
      onChange={(name) => props.save(name)} />
  </div>;
}
```

## Erişilebilirlik ve klavye

Düğmenin erişilebilir adı geçerli ikonu da söyler ("Category icon: folder"). Panelde Tab arama, chip'ler ve ızgara
arasında gezer; her ikon kendi adıyla anılan bir düğmedir, seçili olanda `aria-pressed` vardır; Enter ya da Boşluk onu
seçer, paneli kapatır ve odağı düğmeye geri verir. Escape değişiklik yapmadan kapatır. Arama sürerken eşleşen ikon
sayısı nazikçe (polite) duyurulur.

## Sık yapılan hatalar

- Düz bir `value={$icon}` verip seçicinin onu geri yazmasını beklemek: salt okunur `value` yalnızca okunur;
  `bind:value={$icon}` kullan (ya da `onChange` içinde yaz).
- Yüklenemeyen bir paketi beklemek: ızgara sonsuza dek yüklemek yerine bir hata ("Icons could not be loaded" / çevrilmiş
  metin) gösterir ve sayfa yenilenene kadar yükleme yeniden denenmez.
- Adı yerine ikon nesnesini saklamak: değer bir metindir; ikonu `ICONS[name]` ile bul.
- Paket değerinin önekini unutmak: `"lucide:arrow-left"` `ICONS`'tan değil Lucide paketinden gelir; onu
  `registerIconPack(…)` sonrasında `march/icons/packs`'teki `<Icon name={value} />` ile çiz.
- `load` içinde tüm paketleri baştan yüklemek: dinamik bir `import()` döndür; setin kodu yalnız seçilince insin.
