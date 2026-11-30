`Joined` birkaç parçayı tek parça gibi çizer. İçine koyduğun her şey (kartlar, bir kod görünümü, bir önizleme, bir alan
ve bir düğme) kendi kenarlığını, yuvarlak köşelerini, kenar boşluğunu ve gölgesini kaybeder; bütün tek bir çerçeve, tek
bir köşe yarıçapı ve parçalar arasında ince bir çizgi alır. Canlı bir demo ile kaynak kodunun tek bir panel gibi
görünmesi ya da bir arama alanıyla düğmesinin tek bir denetim gibi görünmesi böyle olur. Parçalar varsayılan olarak alt
alta, istersen yan yana dizilir.

## Ne zaman kullanılır

- Koduyla bir önizleme, gövdesiyle bir başlık, tek bir yüzey gibi okunması gereken iki kart: **Joined**.
- Bir formda yanına düğme ya da birim eklenmiş metin alanı: `direction="horizontal"` ile Joined; yalnızca düğmeler için
  **ButtonGroup** aynı görünümü düğme anlamıyla verir.
- Aralarında boşlukla ayrı kalması gereken parçalar: **Stack** ya da **Grid**.
- Başlığı ve içeriği olan tek bir yüzey: tek bir **Card** yeter.

## Nasıl çalışır

`Joined` bir kez çalışır ve bir `<div class="m-joined">` döndürür: `overflow: hidden` taşıyan, temanın kenarlık ve
yüzey rengiyle seçilen yarıçapı alan bir flex sütunu (ya da satırı). **Doğrudan alt öğelerine** uygulanan bir CSS
kuralı onların kenar boşluğunu, kenarlığını, yarıçapını ve gölgesini kaldırır (`!important` ile; hangi bileşen olursa
olsun çalışır) ve ilkinden sonraki her alt öğeye bir üst kenarlık (yan yanayken başlangıç kenarlığı) çizer. Bir
parçanın içindekiler kendi stillerini korur. Sınıf bir bağlamadır; `direction`, `radius`, `border`, `dividers` ve
`class` bir sinyalden değişebilir. Diğer prop'lar (`role`, `aria-*`, `data-*`, `id`, `style`) elemente geçer.

## Prop'lar

- `direction` — `"vertical"` (varsayılan: alt alta) ya da `"horizontal"` (yan yana).
- `radius` — bütünün köşe yarıçapı, temanın yarıçap ölçeğinden bir adım: `0` (köşeli), `1`, `2`, `3`, `4` ya da
  `"full"` (hap). Varsayılan: temanın kendi yarıçapı (`--m-radius`).
- `border` — `false` dış çerçeveyi saydam yapar (parçalar arasındaki çizgiler kalır). Varsayılan `true`.
- `dividers` — `false` parçalar arasındaki çizgileri kaldırır. Varsayılan `true`.
- `class` — köke (`.m-joined`) eklenen sınıf.
- `children` — parçalar.

## Örnek

```tsx
import { Joined, CodeView, TextInput, Button } from "march/ui";

const code = `<Button variant="primary">Save</Button>`;

function Demo() {
  let $query = "";
  return <div>
    {/* a live preview and its source, framed as one panel */}
    <Joined>
      <div class="demo-preview"><Button variant="primary">Save</Button></div>
      <CodeView code={code} lang="tsx" />
    </Joined>
    {/* a search field and its button as one control */}
    <Joined direction="horizontal" radius="full" role="group" aria-label="Search">
      <TextInput bind:value={$query} placeholder="Search…" />
      <Button variant="primary">Search</Button>
    </Joined>
  </div>;
}
```

## Erişilebilirlik ve klavye

Joined düz bir `div`'dir; parçalar kendi rollerini, adlarını ve klavye davranışlarını korur. Parçalar tek bir denetim
oluşturuyorsa (bir alan ve düğmesi) Joined'e `role="group"` ve bir `aria-label` ver; yardımcı teknoloji onları birlikte
duyursun. Bir parçanın odak halkasını o parça çizer; dış kenarda `overflow: hidden` onu kesebilir, bu yüzden kenardaki
alanların odakta hâlâ görünür bir halka gösterdiğini kontrol et.

## Sık yapılan hatalar

- Bir parçanın kendi kenarlığının kalmasını beklemek: yalnızca doğrudan alt öğeler düzleşir, ama hepsi düzleşir. İçte bir
  çerçeve görünsün istiyorsan parçayı düz bir `div`'e sar.
- Bir parçanın içinde portal kullanmadan çizilen bir menü ya da ipucu: `overflow: hidden` onu keser. March'ın Menu,
  Popover ve Tooltip'i bir katmanda açılır, etkilenmez.
- Parçalar arasına boşluk için kenar boşluğu vermek: kaldırılır. Parçaların arasında boşluk gerekiyorsa birleşmemeleri
  gerekir.
