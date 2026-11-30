`CornerControls`, sayfa genelindeki denetimlerin yerleştiği dört sabit sayfa köşesinden biridir: yukarı çık düğmesi,
sohbet balonu, "Geri bildirim gönder" düğmesi, "çevrimdışı" rozeti. Köşeler olmasa her biri kendi
`position: fixed; bottom: 16px; right: 16px` değerini seçer ve hepsi üst üste biner. Köşelerle bir denetim kendini hiç
konumlandırmaz: bir köşeye eklenir; köşe denetimlerini sabit bir sırayla, aralarında boşluk bırakarak, ekran kenarından
ve telefonun güvenli alanlarından uzakta bir sütunda dizer.

Dört köşe `top-start`, `top-end`, `bottom-start` ve `bottom-end`'dir. Mantıksaldırlar: soldan sağa bir sayfada `end`
sağ taraftır, sağdan sola bir sayfada (`dir="rtl"`) sol taraftır; aynı kod Arapça ya da İbranice'de de çalışır.

## Ne zaman kullanılır

- Çoğu zaman `CornerControls`'u çizmen **gerekmez**: `addCornerControl(corner, node)` köşeyi ilk kullanımda kendisi
  oluşturur. Köşe elementinin kendi ağacının içinde durmasını istediğinde (bir `m:theme` / `m:color` kapsamını
  devralsın diye) ya da ona kendi erişilebilir `label`'ını veya `class`'ını vermek istediğinde çiz.
- Sağ alt (bottom-end) köşe için `BottomRightControls`, `corner`'ı sabitlenmiş aynı bileşendir.
- Bir `Layout` içinde onun `corners` prop'unu (`corners={{ "top-end": <Status /> }}`) ya da
  `useLayout().add(corner, node)`'u kullan: ikisi de aynı köşelere gider ve layout ile birlikte kalkar.
- Kendiliğinden çıkıp kaybolan bir ileti (kaydedildi, başarısız): köşe denetimi değil, `toast`.
- Bütün sayfaya değil tek bir panele ya da karta ait denetim: onu normal yerleşimle o panelin içine koy.

## Nasıl çalışır

March her köşe için modül düzeyindeki bir kayıtta tek bir element tutar. `CornerControls` köşe elementini oluşturur ve
onu o köşe olarak kaydeder. Köşeyi daha önce yalnızca bir `addCornerControl` yaptıysa (hiçbir bileşen çizmediyse), o elementteki denetimler yenisine
**taşınır** ve eski element kaldırılır; önceden eklenen hiçbir şey kaybolmaz. Köşe başka bir çizilmiş `CornerControls` ise
ona dokunulmaz, kendi denetimlerini korur ve köşeyi bundan sonra eklenen denetimler için yenisine verir. Bileşen temizlenince
köşeyi geri verir (öncekinin çizilmiş hâli hâlâ sayfadaysa ona); yoksa o köşe için bir sonraki `addCornerControl` yine bir
sayfa katmanında yeni bir köşe kurar.

Element şudur: `<div class="m-corner m-corner-<corner>" data-corner="<corner>" role="group" aria-label="…">`. CSS onu
yapışkan z-index'inde (içeriğin üstünde, pencerelerin altında) `position: fixed` yapar; kenarlardan en az
`--m-space-4` kadar, cihazın güvenli alan payı daha büyükse o kadar uzak durur. Köşenin kendisi işaretçi olaylarını yok
sayar, böylece denetimlerin çevresindeki boş alan sayfadaki tıklamaları engellemez; doğrudan alt öğeleri olayları yine
alır. Boş köşe çizilmez (`:empty { display: none }`) ve yazdırırken bütün köşeler gizlenir.

Denetimler bir sütunda dizilir. Alt köşelerde ilk denetim (en düşük `order`) en altta, kenara en yakın durur; üst
köşelerde en üstte durur. Denetimler köşenin tarafına hizalanır.

## Prop'lar

- `corner` — bu elementin hangi köşe olduğu: `"bottom-end"` (varsayılan), `"bottom-start"`, `"top-start"` ya da
  `"top-end"`. Bir kez okunur.
- `label` — grubun erişilebilir adı; metin ya da erişimci. Varsayılan: uygulamanın diline çevrilen "Page controls"
  ("Sayfa denetimleri"). Canlıdır.
- `class` — köşe elementine `.m-corner` ve `.m-corner-<corner>` yanına eklenen sınıflar. Canlıdır.

Olayı yoktur; içindeki denetimler kendi olaylarını işler.

## Örnek

```tsx
import { If } from "march";
import { CornerControls, addCornerControl, Badge, Button } from "march/ui";

function OfflineBadge() {
  // joins the top-end corner while this component lives, and leaves with it
  addCornerControl("top-end", <Badge tone="danger" variant="solid">Offline</Badge>);
  return null;
}

function ChatLauncher(props: { open: () => void }) {
  // order 10: above lower orders (a back-to-top button at 0 stays nearest the bottom edge)
  addCornerControl("bottom-end", <Button shape="pill" variant="primary" on:click={props.open}>Chat with us</Button>, 10);
  return null;
}

function App(props: { online: () => boolean; openChat: () => void }) {
  return <main m:color="brand-blue">
    {/* rendered here, so the corner and its controls are inside the brand-blue colour scope */}
    <CornerControls corner="bottom-end" label="Help and support" />
    <ChatLauncher open={props.openChat} />
    {/* the badge exists only while offline: the If branch owns OfflineBadge, its cleanup removes the badge */}
    <If when={!props.online()}><OfflineBadge /></If>
  </main>;
}
```

## Erişilebilirlik ve klavye

Her köşe erişilebilir adı olan bir `role="group"`'tur; odak içine girince ekran okuyucu "Sayfa denetimleri"ni (ya da
senin `label`'ını) okur. Köşe klavye işleme eklemez: Tab denetimlere DOM sırasıyla ulaşır. Modal bir pencere açıkken
köşeler sayfanın geri kalanıyla birlikte `inert` olur.

## Sık yapılan hatalar

- Aynı köşe için iki `CornerControls` çizmek: ikisi de kalır, ama ikincisi oradayken yeni denetimler ona gider; denetimler
  iki yere bölünür. Her köşe için en fazla bir tane çiz.
- `corner`'ın sonradan değişmesini beklemek: bir kez okunur. Gerekirse anahtarlı bir dalda başka bir `CornerControls`
  çiz.
- Denetimlere kendi `position: fixed` değerini vermek: sütundan çıkar ve yine üst üste biner. Yerleştirmeyi köşeye
  bırak.
- Okunacak sayfa içeriğini köşeye koymak: köşeler sayfanın üstünde yüzer ve yazdırırken gizlenir.
