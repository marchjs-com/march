`Segmented`, seçili olanı kabarık duran birleşik düğmeler sırası olarak çizilen kompakt bir tekli seçimdir: Liste /
Izgara, Gün / Hafta / Ay, °C / °F, Açık / Koyu / Sistem. Az yer kaplar ve geçerli seçim bir bakışta görünür; bu yüzden
RadioGroup'un fazla yüksek, Select'in seçenekleri gizleyeceği araç çubuklarına, kart ve grafik başlıklarına uyar. Her
parça bir metin, bir ikon ya da ikisini taşıyabilir; seçili parça yerinde kabaran bir dolguyla ya da parçadan parçaya
kayan tek bir başparmakla işaretlenir.

## Ne zaman kullanılır

- Bir görünümü ya da birimi hemen değiştiren iki ila altı kısa seçenek: **Segmented**.
- Açıklama, fiyat ya da daha çok yer isteyen seçenekler: **RadioGroup** (`variant="card"`'ı dene).
- Daha çok seçenek ya da uzun etiketler: **Select** ya da **RadioGroup**.
- Aynı anda birden çok açık seçenek (kalın + italik): `pressed`'li **Button**'lar ya da bir **ButtonGroup**.
- İçerik panelleri arasında geçiş: **Tabs** (panelleri ve ARIA'larını yönetir).

## Nasıl çalışır

Bileşen bir kez çalışır ve her seçenek için bir `<button role="radio">` tutan, `role="radiogroup"` olan bir `div`
döndürür. `options` değişince (erişimci olabilir) düğmeler yeniden çizilir.

- **Değer.** `bind:value`, bir sinyal, `value` + `onChange` ya da denetimsiz başlangıç; varsayılan `null`. Bir parçaya
  tıklamak onun `value`'sunu türünü koruyarak yazar (sayı sayı kalır). Nesneler JSON'larıyla eşleştirilir.
- **Seçenekler.** `["Day", "Week"]`, `"Day, Week"` ya da `[{ value, label?, icon?, title?, disabled? }]`. `label`'ın
  varsayılanı değerdir; `icon` ile `label: ""` yalnız ikonlu bir parça yapar, erişilebilir adı `title`'ıdır. `title`
  aynı zamanda ipucudur (bir seçeneğin neden devre dışı olduğunu söyle).
- **Gösterge.** `"fill"` (varsayılan) seçili parçayı yerinde kabartır. `"slide"` düğmelerin arkasına tek bir başparmak
  ekler ve ortak kayan göstergeyle onu seçili parçaya taşır; denetim yeniden boyutlanınca ya da seçenekler değişince,
  parçalar ikinci satıra kaysa bile yeniden ölçer.
- **Tuşlar.** Tab sırasında yalnız seçili parça (hiçbiri seçili değilse ilki) bulunur. ← → (sağdan sola aynalanır) ve
  ↑ ↓ bir sonraki etkin parçaya geçer ve onu seçer; her radyo grubundaki gibi.
- Bir `<Field>` içinde grup alanla adlandırılır (`aria-labelledby`), ilk parça alanın id'sini alır.

## Prop'lar

- `value` / `bind:value` — seçilen seçeneğin değeri; her seçimde `onChange(value)`.
- `options` — yukarıya bak.
- `indicator` — `"fill"` (varsayılan) ya da `"slide"`.
- `size` — `"md"` (varsayılan) ya da araç çubukları ve grafik başlıkları için `"sm"`.
- `disabled` — tüm parçalar; `readonly` — görünür ama değiştirilemez.
- Ortak denetim prop'ları: `id`, `invalid`, `labelledby`, `aria-label`, `onBlur`, `class` (gruba). Renk `m:color`'dan
  gelir.

## Olaylar

Bir tıklamadan ya da seçimi taşıyan bir ok tuşundan sonra `onChange(value)`.

## Örnek

```tsx
import { Segmented } from "march/ui";
import { list, grid, sun, moon, monitor } from "march/icons";

function ProjectsHeader() {
  let $view = "list";
  let $theme = "system";
  return <header class="toolbar">
    <Segmented bind:value={$view} size="sm" aria-label="View" options={[
      { value: "list", label: "", icon: list, title: "List" },   // icon-only: named by title
      { value: "grid", label: "", icon: grid, title: "Grid" },
    ]} />
    <Segmented bind:value={$theme} indicator="slide" aria-label="Theme" options={[
      { value: "light", label: "Light", icon: sun },
      { value: "dark", label: "Dark", icon: moon },
      { value: "system", label: "System", icon: monitor },
    ]} />
    <p>Showing projects as a {$view}</p>
  </header>;
}
```

## Erişilebilirlik ve klavye

Field'ı ya da `aria-label` ile adlandırılan, `aria-checked`'li `role="radio"` düğmelerden oluşan bir
`role="radiogroup"`. Tek Tab durağı; ok tuşları taşır ve seçer (← → sağdan sola sayfalarda aynalanır); devre dışı
parçalar atlanır. Yalnız ikonlu parçalar bir `title` ister; o, `aria-label`'ları olur.

## Sık yapılan hatalar

- Erişilebilir ad vermemek: araç çubuğundaki bir Segmented'in görünür etiketi yoktur; `aria-label` ver.
- `title`'sız yalnız ikonlu parçalar: ekran okuyucu adsız bir radyo duyurur.
- `name` olmadan `FormData`'da değeri beklemek: düğme çizer; yalnızca `name` verilince gizli bir girdi değeri (metin
  olarak) yerel forma taşır.
- Yedi uzun seçenek: satır kırar ve taranması zorlaşır; Select ya da RadioGroup kullan.
