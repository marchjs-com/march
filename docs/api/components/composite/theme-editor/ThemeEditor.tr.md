`ThemeEditor` bir tema oluşturucusudur. Kullanıcı yerleşik bir temadan ya da tek bir vurgu renginden başlar; açık ve koyu
modun renklerini, yazıyı, biçimi, görünümü ve hareketi düzenler; sonucu gerçek bileşenlerden oluşan canlı bir
önizlemede izler ve temayı kod, CSS, JSON ya da paylaşım bağlantısı olarak çıkarır. Büyük bir bileşendir: gövdesi,
Colors sekmesi, önizleme, kaydetme ve diğer sekmeler ayrı parçalar olarak yüklenir ve `march/ui`'dan değil kendi yolundan
içe aktarılır.

## Ne zaman kullanılır

- Kullanıcıların (ya da tasarımcıların) uygulamanın görünümünü özelleştirip saklamasını sağlamak: **ThemeEditor**.
- Yalnız var olan temalar arasında geçiş: `ThemePicker` ya da `ThemeMenu`.
- Tek renk düzenlemek: `ColorPicker`. Tek easing düzenlemek: `EasingCurveEditor`.

## Nasıl çalışır

Editör, düz ve JSON'a uygun bir veri olan bir **taslağa** (`ThemeDraft`) sahiptir ve her denetim onu tek bir geri alma
adımı olarak değiştirir. Geri kalan her şey taslaktan saf fonksiyonlarla türetilir (`draftVars`, `draftToTheme`,
`draftCode`, `draftCss`, `contrastAudit` …).

- **Başlangıç**: taslak `value`'dan (ya da `bind:value`'dan) gelir; yoksa sırayla URL'deki paylaşım bağlantısından
  (`share`), kayıtlı taslaktan (`storageKey`), sonra `base`'ten: kendi id'li bir kopya olarak hazır tema (varsayılan
  `"hadi"`) ya da `"scratch"`, tek bir vurgu rengi.
- **Sekmeler**: Colors (her rol, açık ve koyu için `ColorPicker`, ton ölçeği, tek tıkla düzeltmeli kontrast denetimi),
  Typography (yazı tipleri, taban boyut, ölçek oranı, satır yükseklikleri, ağırlıklar), Shape (yarıçap, aralık, yoğunluk,
  gölge, kenarlık kalınlığı), Style (paneller, parıltı, gölge türü, gradyan vurgu, harf aralığı, simge kalınlığı), Motion
  (süreler ve üç easing eğrisi) ve Export (defineTheme kodu, CSS, JSON, içe aktarma, paylaşım bağlantısı, tema seçicisine ekleme).
- **Önizleme**: `data-m-theme` ve taslağın değişkenlerini taşıyan bir kapsamın içinde gerçek bileşenlerden yapılmış küçük
  bir uygulama ekranı; açık ya da koyu, LTR ya da RTL, hareketli ya da hareketsiz. Sayfanın geri kalanına dokunmaz.
- **Apply to the app** tüm uygulamayı taslağa geçirir (`applyDraft`); yeniden basınca önceki temaya döner. Uygulanmışken
  düzenlemeler ve yeniden adlandırmalar uygulamayı canlı günceller.
- **Save** taslağı `storageKey` altında yerel depolamaya yazar. `warnUnsaved` açıkken değişikliklerle sayfadan ayrılmak
  önce sorulur. Geri al / yinele (düğmeler ya da Ctrl/Cmd+Z) geçmişte gezdirir.

## Prop'lar

- `value` / `bind:value` — `ThemeDraft`. `setValue` ve `onChange` her yeni taslağı alır.
- `base` — başlangıç hazır tema id'si ya da `"scratch"`; varsayılan `"hadi"`. Yalnız değer yokken kullanılır.
- `tabs` — gösterilecek bölümler (`"colors" | "type" | "shape" | "style" | "motion" | "export"`); varsayılan hepsi.
- `preview` — `false` canlı önizlemeyi gizler (editör o zaman tek sütunu doldurur). `previewControls`, üstündeki açık /
  koyu, LTR / RTL ve azaltılmış hareket anahtarlarını gizler.
- `storageKey` — varsayılan `"theme-editor"`; `false` kaydetmeyi (ve Save düğmesini) kapatır.
- `share` — başlarken `?theme=…` okur (varsayılan `true`). `warnUnsaved` — varsayılan `true`.
- `onSave` — kaydedilince taslakla çağrılır. `readonly` — yalnız bakılır, değiştirilmez.
- `presets`, `nameField`, `historyButtons`, `applyButton` — "Start from" satırını, ad alanını, geri al / yinele
  düğmelerini ya da Apply düğmesini gizler (her biri varsayılan `true`).
- `labels` — çerçevenin kendi metinleri; sekmelerin içindeki metinler dil paketini izler (`messages(locale, { … })`).
- `class` — kök `m-te` öğesine ek sınıflar.

## Örnek

```tsx
import { ThemeEditor, draftCss, type ThemeDraft } from "march/components/composite/theme-editor";
import { Button } from "march/ui";

export function ThemeSettings() {
  let $draft: ThemeDraft | null = null;
  return (
    <>
      <ThemeEditor bind:value={$draft} base="night" tabs={["colors", "shape", "export"]} onSave={(d) => console.log("saved", d.id)} />
      {/* the user's theme as a stylesheet, e.g. to upload */}
      <Button disabled={!$draft} on:click={() => $draft && navigator.clipboard.writeText(draftCss($draft))}>Copy CSS</Button>
    </>
  );
}
```

## Erişilebilirlik ve klavye

Editör adlandırılmış bir gruptur; her denetimin bir adı vardır (token düğmeleri rolü ve rengi söyler, kaydırıcıları satırları
adlandırır). Sekmeler ok tuşlarıyla gezilir; token düğmeleri, hazır temalar ve tonlar anahtar düğmelerdir (`aria-pressed`).
Ctrl/Cmd+Z ve Ctrl/Cmd+Shift+Z metin alanları dışında geri alır ve yineler. Kontrast özeti canlı bir bölgedir, içe aktarma
hataları uyarıdır (alert). Önizleme adlandırılmış bir bölgedir; azaltılmış hareket anahtarı sürelerini 0 yapar. Yerleşimde
mantıksal özellikler kullanılır.

## Sık yapılan hatalar

- `march/ui`'dan içe aktarmak: barrel'da yoktur; `march/components/composite/theme-editor`'dan içe aktar.
- `bind:value`'nun kaydedileceğini beklemek: o canlı taslaktır; kaydetmek Save düğmesi (depolama) ya da kendi kodundur.
- Bir sayfada iki editörde aynı `storageKey`'i kullanmak: birbirlerinin kayıtlı taslağını ezerler; her birine kendi anahtarını ver.
