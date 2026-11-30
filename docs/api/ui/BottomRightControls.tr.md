`BottomRightControls`, sayfanın sağ alt (bottom-end) köşesidir; sayfa genelindeki denetimlerin çoğunun istediği yer:
yukarı çık düğmesi, sohbet başlatıcı, "Geri bildirim" düğmesi. Tam olarak `corner="bottom-end"` verilmiş
`CornerControls`'tur; adı, insanların o noktayı "sağ alt" diye düşünmesinden gelir. "End" mantıksaldır: soldan sağa
bir sayfada köşe sağdadır, sayfa sağdan sola (`dir="rtl"`) ise soldadır.

Köşedeki denetimler kendilerini konumlandırmaz. Köşeye eklenirler (`addBottomRightControl(node, order)`) ve köşe
onları bir sütunda dizer: en düşük `order` alt kenara en yakın durur, aralarında boşluk vardır, kenar payı telefonun
güvenli alanına uyar. `ScrollToTop` zaten kendini buraya koyar; böylece senin denetimlerin onu örtmez, onunla aynı
sıraya girer.

## Ne zaman kullanılır

- Genellikle çizmezsin: köşe ilk `addBottomRightControl` / `addCornerControl` çağrısında oluşturulur.
- Köşe elementi senin ağacında durmalıysa (bir `m:theme` ya da `m:color` kapsamını devralsın diye) ya da kendi
  erişilebilir `label`'ı veya bir `class` gerekiyorsa `<BottomRightControls />` çiz.
- Başka bir köşe: `corner="top-end"` gibi bir değerle `CornerControls`.
- Bir `Layout` içinde: onun `corners` prop'u ya da `useLayout().add("bottom-end", node)`.

## Nasıl çalışır

`<div class="m-corner m-corner-bottom-end" data-corner="bottom-end" role="group">` çizer; görünüm alanına sabittir,
içeriğin üstünde, pencerelerin altında durur. Sağ alt köşe daha önce oluşturulmuşsa (önceki bir
`addBottomRightControl` ile bir sayfa katmanında) onun denetimleri bu elemente taşınır, eskisi kaldırılır. Bileşen
temizlenince kaydını siler; sonraki ekleme yeni bir köşe kurar. Köşe boş alanındaki tıklamaları alttaki sayfaya geçirir,
boşken çizilmez, yazdırırken gizlenir. Ayrıntılar: `CornerControls`.

## Prop'lar

- `label` — grubun erişilebilir adı (metin ya da erişimci). Varsayılan: çevrilmiş "Page controls" ("Sayfa
  denetimleri"). Canlıdır.
- `class` — köşe elementine eklenen sınıflar. Canlıdır.

## Örnek

```tsx
import { BottomRightControls, addBottomRightControl, ScrollToTop, Button } from "march/ui";

function FeedbackPill(props: { open: () => void }) {
  // order 10 sits above the back-to-top button (order 0), whatever runs first
  addBottomRightControl(<Button shape="pill" on:click={props.open}>Feedback</Button>, 10);
  return null;
}

function Shell(props: { children: unknown; openFeedback: () => void }) {
  return <div m:theme="night">
    {/* the corner is rendered inside the night theme, so its controls are drawn in it too */}
    <BottomRightControls label="Page tools" />
    <ScrollToTop threshold={600} />
    <FeedbackPill open={props.openFeedback} />
    {props.children}
  </div>;
}
```

## Erişilebilirlik ve klavye

Köşe adı olan bir `role="group"`'tur; odak içine girince ekran okuyucu "Sayfa denetimleri"ni (ya da senin `label`'ını)
okur. Tab denetimlere DOM sırasıyla ulaşır; köşe kendi tuşunu eklemez.

## Sık yapılan hatalar

- `BottomRightControls`'u iki kez çizmek: ikincisi denetimleri alır ve ilk elementi kaldırır.
- Bir denetime kendi `position: fixed` ile `bottom` / `right` değerini vermek: yığından çıkar, diğerlerinin üstüne
  biner.
- `corner` vermek: bu bileşen onu yok sayar (tipinde yoktur); başka köşeler için `CornerControls` kullan.
