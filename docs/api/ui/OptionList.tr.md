`OptionList`, bir panelin, açılır pencerenin ya da kenar çubuğunun içinde duracak bir seçenek listesi çizer: bir tema
seçici (Açık, Koyu, Sistem), bir vurgu rengi listesi, bir düzenleyicideki "blok türü" menüsü, bir arama alanının
altındaki öneriler. Her satırda bir baş kısım (ikon, renk örneği, avatar), bir etiket, bir ipucu, bir son kısım (rozet,
kısayol) ve seçili olanda bir tik bulunabilir. Aynı liste bir radyo seçimleri grubu, bir listbox (bir ya da birkaç
değer) ya da bir komut menüsü gibi davranabilir; klavye odağını ya kendisi alır ya da yanındaki bir metin alanının
tuşlarıyla yönetilir.

## Ne zaman kullanılır

- Bir panel ya da açılır pencere içinde ikonlu veya ipuçlu seçenekler: **OptionList**.
- Form içinde düz bir seçim: **RadioGroup**, **Select** ya da **Segmented** (form denetimi bağlantısını taşırlar).
- Önerili bir metin alanı, eksiksiz bir denetim olarak: **Combobox** (OptionList üzerine kuruludur).
- Komut menüsü açan bir düğme: **Dropdown** / **Menu**; baş kısmı, ipucu ve tiki olan satırlar gerekiyorsa kendi
  panelinde OptionList kullan.

## Nasıl çalışır

Bileşen bir kez çalışır; `options` değişince (erişimci olabilir) satırlar yeniden çizilir. Her satır bir `ListRow`'dur;
aynı `group`'a sahip satırlar tek bir `SectionLabel` başlığının altında toplanır.

- **Roller.** `mode="radio"` (varsayılan): `aria-checked`'li `radio` satırlardan bir `radiogroup`. `mode="listbox"` ya
  da `multiple`: `aria-selected`'li `option` satırlardan bir `listbox`. `mode="menu"`: `menuitem` satırlar; bir `value`
  ile `menuitemradio` olurlar ve tik taşırlar. `keysFrom` ya da `keys={false}` ile liste her zaman bir listbox'tır.
- **Değer.** `value` bir sinyal (okunur ve yazılır), `bind:value`, düz bir değer ya da erişimci olabilir; verilmezse
  liste kendi seçimini tutar. `multiple` ile değer bir dizidir ve seçim bir değeri ekler ya da çıkarır. Değersiz bir
  menü bir komut listesidir: hiçbir şey seçili kalmaz, yalnız `onPick` çağrılır.
- **Odak kipi** (varsayılan): her satır bir düğmedir, biri Tab sırasındadır (seçili satır, yoksa ilk etkin olan); ok
  tuşları, Home, End, Page Up / Down odağı taşır ve devre dışı satırları atlar.
- **Alan kipi** (`keysFrom`): odak verdiğin alanda kalır. OptionList onun tuşlarını dinler, ona `aria-controls` ve
  `aria-activedescendant` yazar, bir satırı vurgular (`active`) ve görünüme kaydırır. Liste kaldırılınca bu dinleyiciler
  ve öznitelikler de kaldırılır.
- **Yönetilen kip** (`keys={false}`): hiç dinleyici yoktur; satırlar `<id>-<index>` id'si alır, vurgu senin `active`
  sinyalini izler. Combobox bunu kullanır.

## Prop'lar

- `options` — `OptionItem[]` ya da erişimci: `{ value, label, hint?, icon?, trailing?, disabled?, group? }`.
- `value` / `bind:value` — seçili değer (`multiple` ile dizi).
- `onPick` — tıklama, Enter ya da Boşlukta `(value, item, event) => void`.
- `multiple` — birden çok değer (listbox rolünü zorlar).
- `mode` — `"radio"` (varsayılan), `"listbox"` ya da `"menu"`.
- `keysFrom` — bir öğe ya da `() => element`: tuşları listeyi yöneten alan.
- `active` — alan / yönetilen kipte vurgulanan satır için `Signal<number>`.
- `keys` — yönetilen kip için `false`.
- `label` — listenin erişilebilir adı.
- `id` — listenin id'si (varsayılan üretilir); satırlar `<id>-<index>` alır.
- `check` — tik: `true` (varsayılan), `false`, kendi ikonun ya da `() => node`.
- `columns` — satır başına öğe (ızgara; oklar iki yönde gezer).
- `size` — `"sm"` ya da `"md"` (varsayılan). `inline` — ipucu etiketin altında değil yanında.
- `overflow` — uzun etiketler için `"ellipsis"` (varsayılan) ya da `"wrap"`.
- `empty` — seçenek yokken gösterilen (varsayılan "No results"); hiçbir şey için `false`.
- `renderOption` — `(item, { selected, active, index }) => node`, satırın içini sen çizersin.
- `class` — listeye.

## Olaylar

Her seçim için `onPick(value, item, event)` (seçimi bir alanın Enter'ı yaptıysa `event` `null`'dır). Bağlı değer
`onPick` çalışmadan önce yazılır.

## Örnek

```tsx
import { OptionList, SearchBox } from "march/ui";
import { sun, moon, monitor } from "march/icons";

function AppearancePanel(props: { commands: { value: string; label: string }[]; run: (id: string) => void }) {
  let $theme = "system";
  let $q = "";
  let input: HTMLInputElement | undefined;
  const $matches = props.commands.filter((c) => c.label.toLowerCase().includes($q.toLowerCase()));
  return <div class="panel">
    <OptionList bind:value={$theme} label="Theme" options={[
      { value: "light", label: "Light", icon: sun },
      { value: "dark", label: "Dark", icon: moon, hint: "Easy on the eyes at night" },
      { value: "system", label: "System", icon: monitor },
    ]} />
    {/* suggestions: focus stays in the search field, its arrow keys move the highlight */}
    <SearchBox bind:value={$q} debounce={0} inputRef={(el) => { input = el; }} />
    <OptionList keysFrom={() => input} options={$matches} check={false} empty="No command"
      onPick={(id) => props.run(id)} />
  </div>;
}
```

## Erişilebilirlik ve klavye

Her listeye bir `label` ver. Odak kipinde liste tek bir Tab durağıdır; ↑ ↓ (ızgarada ← → da, sağdan sola sayfada
aynalanır), Home, End, Page Up / Down gezer, Enter ya da Boşluk seçer. Alan kipinde satırlar odaklanamaz: odak alanda
kalır, alanın ↑ ↓ tuşları vurguyu taşır, Enter seçer; bunlar `aria-activedescendant` ile duyurulur. Grup başlıkları
sunumsaldır, tikler süstür (`aria-hidden`): seçim `aria-checked` / `aria-selected` ile söylenir.

## Sık yapılan hatalar

- `bind:` ve `onPick` olmadan `value={$theme}` vermek: liste seçimi gösterir ama hiç yazmaz.
- Bir ayar için `mode="menu"` kullanmak: komutlar durum tutmaz; "hangisi açık" için varsayılan radyo kipini kullan.
- `keysFrom`'a henüz var olmayan bir öğe vermek: alan oluşturulduktan sonra okunsun diye `() => input` ver.
- Bir formda RadioGroup yerine OptionList kullanmak: `name`'i ve Field bağlantısı yoktur.
