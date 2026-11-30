`ThemeMenu`, bir üst çubuk için tek "Appearance" (Görünüm) düğmesidir. Basılınca üç bölümlü bir panel açar: açık / koyu /
sistem, renk teması (her biri canlı bir renk örneği ya da önizleme kartıyla) ve vurgu rengi. Kişinin seçtiği her şey
anında bütün sayfaya uygulanır. `ThemePicker` ve `AccentPicker`'ın tek başlarına gösterdiği aynı içeriktir, tek bir
düğmenin arkasına konmuştur; böylece sitenin üç ayrı denetime ihtiyacı kalmaz.

## Ne zaman kullanılır

- Başlıkta ya da ayarlarda, insanların uygulamanın görünümünü seçtiği tek yer: **ThemeMenu**.
- Yalnızca açık / koyu / sistem, satır içi bir anahtar olarak: **ThemePicker**'ın kip denetimi ya da `theme()`'e bağladığın
  bir Segmented.
- Yalnızca vurgu rengi: **AccentPicker**.
- Bir temayı sayfayı değiştirmeden sayfa **içinde** önizleyen tema düzenleyicisi: `value` ve `onChange` ile **ThemeMenu**
  (aşağıda).

## Nasıl çalışır

`ThemeMenu`, düğmesi bir ikon (bir palet; `icon` ile kendin, yalnız metin için `icon={false}`) olan ve "Appearance" etiketli
(`label`) bir `Dropdown`'dır. Panelin içeriği ayrı bir modüldür ve bir menü çizilir çizilmez yüklenir; böylece yalnızca
düğmeyi gösteren sayfa, panelin kodunu gerekene dek taşımaz (genellikle ilk tıklamada hazırdır).

- **Bölümler.** `modes` (açık / koyu / sistem), `themes` (renk temaları) ve `accents` (sunulacak vurgu renkleri; renk
  jetonları dizisi, bölümü kaldırmak için `false`). `headings={false}` "Theme" ve "Accent" başlıklarını gizler; adlarını
  `labels.theme` / `labels.accent` ile değiştir.
- **Tema görünümü.** `view="list"` (varsayılan) renk örnekli satırlar, `view="cards"` her biri kendi temasında çizilmiş
  küçük önizleme sayfalarından bir ızgara gösterir. `mode` bu örneklerin ve kartların açık ya da koyu görünümünü sabitler.
- **Düğme.** `current`, düğmenin yalnızca ikon yerine kullanımdaki temayı (renk örneği ve adı) göstermesini sağlar; `size`
  `"md"` ya da ince bir araç çubuğu için `"sm"`; `placement` panelin açıldığı yer (varsayılan `"bottom-end"`); `class`
  düğmeye, `panelClass` panele gider.
- **Sayfa teması ve kendi teması.** Varsayılan olarak seçimler sayfanın temasını, kipini ve vurgusunu tema yöneticileri
  aracılığıyla değiştirir. `value` ve `onChange` ile menü kendi temasını yönetir: `value`'yu gösterir, seçimde
  (varsa) `onChange(id)`'yi çağırır ve sayfa temasını **değiştirmez**. Menünün temasını ayrı kılmak için yalnız `value`
  yeter: gösterilir, `onChange` verip `value`'yu güncellemedikçe seçim hiçbir şeyi değiştirmez. `page`, değeri `""` olan ilk bir "Page theme" girdisi
  ekler (önizleme sayfanın kullandığını izler). Bunu, `m:theme` taşıyan çerçeveli bir alanda tema önizlemek için kullan.
  Bu kipte yalnızca tema listesi ayrıdır: açık / koyu / sistem ve vurgu bölümleri yine sayfayı değiştirir; sayfa
  dokunulmaz kalacaksa bunları kapat (`modes={false}`, `accents={false}`).

## Prop'lar

`label`, `icon`, `size`, `placement`, `class`, `panelClass`, `current`, `modes`, `themes`, `accents`, `headings`, `labels`,
`view`, `mode`, `value`, `onChange`, `page`; her biri yukarıda anlatıldı.

## Örnek

```tsx
import { ThemeMenu } from "march/ui";

// the whole look from one top-bar button; its trigger shows the current theme
const TopBar = () => <header class="top-bar">
  <h1>Acme</h1>
  <ThemeMenu current view="cards" accents={["primary", "brand-blue", "brand-green", "brand-pink"]} />
</header>;

// a theme previewer: the page is not changed, only the chosen id is reported
function ThemePreview() {
  let $id = "";
  return <div>
    <ThemeMenu value={$id} onChange={(id) => { $id = id; }} page modes={false} accents={false} label="Preview theme" />
    <div m:theme={$id || undefined} class="preview-frame">…the preview…</div>
  </div>;
}
```

## Erişilebilirlik ve klavye

Düğmenin erişilebilir bir adı vardır (yalnızca ikon görünse bile etiket) ve bir panel açar (`Dropdown`). Kip anahtarı
bölümlü bir denetimdir; temalar ve vurgular, her birinin kendi erişilebilir adı olan tek seçimli seçenek listeleridir;
bu yüzden "Theme" ve "Accent" başlıkları süstür (`aria-hidden`). Her seçenek adını metin olarak taşır; renk örneği tek
ipucu değildir.

## Sık yapılan hatalar

- `onChange` olmadan `value` verip seçimin kalıcı olmasını beklemek: menünün kendi teması vardır, sayfa değişmez; ama
  gösterilen tema yalnız `value`'yu kendin güncellersen değişir.
- `value`'nun kip ve vurgu bölümlerini de ayıracağını beklemek; onlar her zaman sayfaya etki eder.
- Onu kendi düğmenin içine sarmak: zaten bir düğmedir; `class`, `size` ve `current` ile biçimlendir.
