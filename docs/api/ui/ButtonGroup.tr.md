`ButtonGroup`, birbirine ait düğmeleri yan yana koyar ve yardımcı teknolojilere bunların tek bir küme olduğunu söyler.
Bir düzenleyicideki "Kalın / İtalik / Altı çizili", bir listenin altındaki "Önceki / Sonraki" ya da bir raporun
üstündeki "Dışa aktar / Yazdır / Paylaş" gibi. Görsel olarak ya düğmeler arasında küçük bir boşluk bırakır (varsayılan)
ya da onları kenarlıkları ortak tek bir şeritte birleştirir (`attached`). Anlam olarak erişilebilir adı olan bir
`<div role="group">`'tur; ekran okuyucu ilk düğmeden önce "Metin biçimi, grup" der.

## Ne zaman kullanılır

- Birlikte gösterilen birkaç ilgili eylem: **ButtonGroup**.
- Birkaç seçenekten tam olarak birini seçmek (Gün / Hafta / Ay, Liste / Izgara): **Segmented**. O bir radyo grubudur,
  seçimi duyurur ve ok tuşlarıyla gezilir; düğmelerden oluşan bir ButtonGroup bunların hiçbirini yapmaz.
- Her genişliğe sığması gereken, araçlarla dolu bir çubuk: **OverflowToolbar** (sığmayan öğeler "More" menüsüne gider,
  ok tuşlarıyla gezinme, tek Tab durağı).
- Formun ya da pencerenin altındaki düğmeler: düz bir `Button` sırası (ya da pencerenin alt bölümü) yeter; ekran
  okuyucu için gruplanacak bir şey yoktur.

## Nasıl çalışır

`ButtonGroup` bir kez çalışır ve tek bir `<div>` döndürür. Kendi durumu yoktur, alt öğelerine dokunmaz: içerideki
düğmeler kendi prop'larını, tıklamalarını ve odaklarını korur. Eklediği şeyler:

- `class="m-btn-group"`: daralınca alt satıra geçen, temanın `--m-space-2` boşluğunu kullanan satır içi bir flex sıra.
- `attached` ile `m-btn-group-attached` sınıfı: boşluk yok, iç köşeler düz, dış uçlar yuvarlak; komşu kenarlıklar bir
  piksel üst üste biner, şeritte düğmeler arasında tek çizgi görünür. Köşeler mantıksal özelliklerle yazılır;
  sağdan sola bir sayfada yuvarlak uçlar yine dışta kalır.
- `role="group"` ve `label`'dan gelen `aria-label` (`label` verilmezse `aria-label` yazılmaz).

Birleşik görünüm yalnızca **doğrudan `.m-btn` alt öğelerine** uygulanır: `Button` (`href`'li olsa da) uyar; bir
`IconButton` (`m-icon-btn` sınıfı) ya da `Tooltip` veya başka bir elemente sarılmış Button birleşik köşeleri almaz.

## Prop'lar

- `label` — grubun erişilebilir adı (metin ya da erişimci). Düğmelerin amacı yalnız etiketlerinden anlaşılmıyorsa her
  zaman ver ("Metin biçimi", "Sayfalama").
- `attached` — `true` düğmeleri tek şeritte birleştirir. Varsayılan `false`. Grup oluşturulurken bir kez okunur.
- `class` — grubun `<div>`'ine eklenen sınıflar (metin, dizi ya da nesne; reaktif olabilir).
- `children` — düğmeler.

## Örnek

```tsx
import { ButtonGroup, Button } from "march/ui";
import { bold, italic, strikethrough, download } from "march/icons";

function FormatBar(props: { doc: { bold: boolean; italic: boolean; strike: boolean }; exportAs: (kind: "pdf" | "csv") => void }) {
  let $bold = props.doc.bold;
  let $italic = props.doc.italic;
  let $strike = props.doc.strike;
  return <div class="bar">
    {/* one strip of toggles; each Button carries its own aria-pressed */}
    <ButtonGroup label="Text style" attached>
      <Button icon={bold} pressed={$bold} on:click={() => { $bold = !$bold; }}>Bold</Button>
      <Button icon={italic} pressed={$italic} on:click={() => { $italic = !$italic; }}>Italic</Button>
      <Button icon={strikethrough} pressed={$strike} on:click={() => { $strike = !$strike; }}>Strike</Button>
    </ButtonGroup>
    {/* spaced group: separate actions that still belong together */}
    <ButtonGroup label="Export">
      <Button icon={download} on:click={() => props.exportAs("pdf")}>PDF</Button>
      <Button on:click={() => props.exportAs("csv")}>CSV</Button>
    </ButtonGroup>
  </div>;
}
```

## Erişilebilirlik ve klavye

Grup `aria-label`'lı bir `role="group"`'tur; küme adıyla duyurulur. Klavye davranışı içerideki düğmelerinkidir: her
biri ayrı bir Tab durağıdır, Enter ya da Space ile çalışır. ButtonGroup ok tuşu gezinmesi eklemez; tek Tab durağı ve
oklar gerekiyorsa `OverflowToolbar`'ı (ya da roving-focus davranışını), tek seçim için `Segmented`'ı kullan.

## Sık yapılan hatalar

- Tek seçim için kullanıp "seçili" düğmede `variant="primary"`'yi açıp kapamak: ekran okuyucu hangisinin seçili
  olduğunu duymaz. `Segmented` kullan.
- `attached` bir gruba `IconButton` koyup birleşik şerit beklemek: yalnızca `.m-btn` alt öğeleri birleşir. `icon` ve
  `aria-label` ile `Button` kullan ya da grubu boşluklu bırak.
- Düğmeler yalnız ikonluysa ya da genel adlıysa ("1", "2", "3") `label`'ı unutmak: grubun adı olmaz.
- `attached`'ı bir sinyalle değiştirmek: bir kez okunur; bunun yerine farklı bir grup çiz.
