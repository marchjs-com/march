`Presentation`, tarayıcıda bir slayt sunumu gösterir: çocuk olarak `Slide` öğeleri yazarsınız; o da size 16:9 bir sahne,
klavye ve dokunmatik gezinme, sayaç, ilerleme çizgisi, tam ekran, notlu ve süre sayaçlı bir konuşmacı görünümü ve bir
yazdırma düzeni verir. Konuşmalar, ürün turları ve pitch sunumları içindir; siteninizin geri kalanının yanında web'de
yaşar, başka bir araca aktarmanız gerekmez.

## Ne zaman kullanılır

- Bir web sayfasından sunulan konuşma, demo anlatımı ya da pitch: **Presentation**.
- Okuyucunun kaydırarak ilerlediği yönlendirmeli anlatı: `ScrollStory`.
- Seçimlerle ilerleyen anlatı: `BranchingStory`.
- İnsanların serbestçe gezdiği kart karuseli: sunum değil, normal bir liste ya da `HorizontalScroll`.

## Nasıl çalışır

`Presentation` bir kez çalışır. `Slide` çocuklarını sayar (metin ya da sayı çocuk bir başlık slaytı olur), yalnız geçerli
olanı gösterir (diğerleri `inert` ve `aria-hidden`) ve aralarında bir geçişle gezinir. Konum bir çifttir: slayt ve onun
içindeki **adım**. Adımlar `Appear` gruplarından gelir: "ileri" önce slaytın kalan adımlarını gösterir, ancak ondan
sonra sonraki slayta geçer; "geri" aynı şekilde geri gider.

- **Gezinme.** Sağ, Aşağı, Page Down ve Space ileri; Sol, Yukarı ve Page Up geri götürür; Home ve End ilk ve son konuma
  atlar. Sağdan sola yazıda yatay oklar yer değiştirir. Dokunmatik ekranda sahneyi kaydırarak (swipe) gezilir; önceki /
  sonraki düğmeleri de parçaları adım adım geçer. Fare tekerleği konumu yalnız tam ekranda ya da konuşmacı görünümünde
  değiştirir (normal sayfa kendi kaydırmasını korur). Odak bir input, textarea, select ya da düzenlenebilir öğedeyken
  tuşlar yok sayılır.
- **Denetimli indeks.** Prop verilmezse sunum kendi konumunu tutar. `index` ile `setIndex` birlikte onu denetimli yapar
  (`bind:index={$slide}`): slayt numarası bir sinyalde ya da URL'de yaşayabilir; dışarıdan gelen bir değişiklik (geri
  düğmesi) o slaytı hiçbir adım gösterilmeden açar.
- **Geçiş.** `slide` (varsayılan), `fade`, `zoom`, `none` ya da kendi `(incoming, outgoing, direction) => void`
  işleviniz; `direction` ileri için `1`'dir ve RTL zaten uygulanmıştır. Azaltılmış harekette slaytlar hareketsiz değişir.
- **Tam ekran.** Düğme ve `F` tuşu (`fullscreen={false}` ikisini de kaldırır).
- **Konuşmacı görünümü.** `presenter` görünümü sunumun içine çizer: sıradaki slayt hareketsiz bir önizleme olarak,
  geçerli slaydın notları (`notes` prop'u) ve bir süre sayacı (`timer={false}` gizler). `P` tuşu ve bir konuşmacı düğmesi
  `presenterUrl` adresini açılır pencerede açar; o adres aynı sunumu `presenter` ile çizmelidir. Aynı sunumun pencereleri
  `sync` adlı sekmeler arası kanalla eşit adımda kalır (varsayılan `"deck"`; bir sitede iki sunum varsa her birine ayrı
  ad verin; `false` eşlemeyi kapatır).
- **Yazdırma.** Yazdırınca (ya da PDF kaydedince) her slayt kendi sayfasına, tüm adımlar görünür olarak konur.

## Prop'lar

- `children` — slaytlar.
- `index`, `setIndex` — geçerli slayt (0'dan başlar) ve onu denetimli yapan geri çağrı.
- `transition` — yukarıda. `label` — sunumun erişilebilir adı (varsayılan "Presentation").
- `controls` (varsayılan true) — sahnenin altındaki satır. `counter` — "Slayt 3 / 12" metni: `true`, `false` ya da
  `(index, total) => content` (`index` 0'dan başlar). `progress` (varsayılan true) ve `progressColor` — sahnenin altındaki çizgi.
- `presenter`, `presenterUrl`, `sync`, `timer`, `fullscreen` — yukarıda anlatıldığı gibi.
- `icons` — `previous`, `next`, `speaker`, `fullscreen` için kendi ikonlarınız.
- `labels` — sunumun yazdığı her metin (`previous`, `next`, `speaker`, `fullscreen`, `pages`, `counter`, `deck`,
  `speakerView`, `upNext`, `end`, `notes`, `noNotes`, `elapsed`); varsayılanlar çevrilmiştir.
- `class` — sunuma ek sınıf.

## Örnek

```tsx
import { Presentation, Slide, Appear } from "march/landing";

function Launch() {
  // the slide number lives in a signal, so the page can show it or sync it with the URL
  let $slide = 0;
  return <Presentation
    bind:index={$slide}
    label="Launch keynote"
    transition="zoom"
    presenterUrl="/keynote/presenter"
    counter={(i, total) => `${i + 1} / ${total}`}
  >
    <Slide layout="title" tone="brand" notes="Open with the customer story.">
      <h1>Meet March</h1>
    </Slide>
    <Slide notes="Three points, one breath each.">
      <h2>Why teams switch</h2>
      <Appear effect="up">
        <li>No re-renders</li>
        <li>Tiny bundles</li>
        <li>One mental model</li>
      </Appear>
    </Slide>
    {"Questions?"}
  </Presentation>;
}
```

## Erişilebilirlik ve klavye

Sunum, odaklanabilir bir `region`'dır; `aria-roledescription="slide deck"` (`labels.deck` ile çevrilebilir) ve `label`'dan
gelen erişilebilir bir adı vardır. Üstüne tıklayın ya da Tab ile gelin, sonra yukarıdaki tuşları kullanın. Sayaç nazik bir
canlı bölgedir, yeni konum duyurulur; ilerleme çizgisi süstür. Geçerli olmayan slaytlara odaklanılamaz ve okunamaz.

## Sık yapılan hatalar

- Odak sayfanın başka yerindeyken ok tuşlarının çalışmasını beklemek: tuşlar sunumda (tam ekranda sayfada) dinlenir. Önce
  sunuma odaklanın.
- Bir sitede iki sunumu ayrı `sync` adı vermeden kullanmak: pencereleri birbirini yönetmeye başlar.
- `presenterUrl`'yi `presenter` ile bir `Presentation` çizmeyen sayfaya vermek: açılan pencere işe yaramaz.
- `index`'i `setIndex` olmadan vermek: prop yalnız başlangıç slaytıdır; sonraki değişiklikleri yok sayılır, çünkü sunum
  kendi konumunu tutar. Dışarıdan yönetmek için `bind:index` kullanın ya da iki prop'u birden verin.
