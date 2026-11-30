`OverlayScope`, içinde açılan katmanları içinde tutan bir kutudur. Normalde bir çekmece, pencere, menü ya da bildirim
bütün tarayıcı penceresini kaplar, çünkü sayfanın üstündeki bir katmanda çizilir. Onu açan içerik bir önizleme
bölmesinde gösterilen bir web sitesi, bir **DevicePreview** içindeki telefon, bir pano paneli ya da bir bileşen demosu
olduğunda bu yanlıştır: önizlenen sitenin çekmecesi pencerenin değil, önizlemenin kenarından kaymalıdır. O içeriği bir
OverlayScope'a sar; katmanları kutunun içinde açılsın.

## Ne zaman kullanılır

- Kendi katmanlarını açan bir sitenin ya da bileşenin önizlemesi veya demosu: **OverlayScope**.
- Aynı davranışa ek olarak dokunma ve cihaz olayları olan bir telefon ya da tablet çerçevesi: ekranı bir OverlayScope
  olan **DevicePreview**.
- Bir kapsamın içinden açılsa da sayfayı kaplaması gereken bir pencere (bir düzenleyici panelindeki "projeyi gerçekten
  silelim mi?" onayı): kapsamı koru, o pencereyi `target: "page"` ile aç.
- Yalnızca içeriği kırpmak: bir kutuda `overflow: hidden`; OverlayScope kırpmaz, katmanların nerede yaşadığını değiştirir.

## Nasıl çalışır

Bileşen bir kez çalışır ve alt öğeleri taşıyan bir `<div class="m-overlay-scope">` döndürür. Üzerine `position:
relative` ve `contain: layout` yazar (CSSOM üzerinden; sıkı bir İçerik Güvenliği Politikası ile de sorun olmaz); bu,
kutuyu içindeki her `position: fixed` elementin kapsayan bloğu yapar: bir çekmecenin ya da pencere arka planının
`inset: 0`'ı artık kutuyu kaplar, o bileşenlerde hiçbir değişiklik gerekmez. `isolation: isolate` ona kendi yığın
bağlamını verir; böylece katmanları sayfanınkilerle karışmaz.

İçindeki her şeye `OverlayScopeContext`'i de sağlar. Bir katman açılırken `openDialog`, `openDrawer`, `prompt`,
`confirm` ve `<Portal layer>` **overlayScopeFor()**'a sorar; o da bu kutuyu çağıran bileşenden, işlenen olayın
elementinden ya da odaktaki elementten bulur. Katman sonra kutuya eklenir. Modal bir katman yalnızca kutunun diğer
içeriğini etkisiz (inert) yapar; dışarıdaki sayfa çalışmaya devam eder. Kapsam ya da katman gidince her şey her
zamanki gibi kaldırılır.

## Prop'lar

- `class` — kutuya eklenen sınıf (metin, dizi, nesne ya da erişimci). Ona bir boyut ver: yükseklik vermezsen kutu
  içeriği kadardır.
- `children` — içerik. Onun açtığı ya da odak onun içindeyken açılan katmanlar kutuda kalır.

Katmanlar `target` seçenekleriyle seçer: `"nearest"` (varsayılan: varsa bu kapsam), `"page"` (her durumda bütün pencere)
ya da bir kapsam elementi.

## Örnek

```tsx
import { OverlayScope, Button, openDrawer, openDialog } from "march/ui";

function SitePreview() {
  return <OverlayScope class="site-preview">
    {/* opened from inside the scope: the drawer slides in from the preview's edge */}
    <Button on:click={() => openDrawer((close) => <MobileMenu onPick={() => close()} />, { side: "start" })}>
      Menu
    </Button>
    {/* this one must cover the whole window */}
    <Button variant="danger" on:click={() => openDialog(() => <ResetWarning />, { target: "page" })}>
      Reset the site
    </Button>
  </OverlayScope>;
}
```

```css
.site-preview { height: 640px; border: 1px solid var(--m-border); overflow: auto; }
```

## Erişilebilirlik ve klavye

Kapsamda açılan bir pencereye odak girer ve kapanınca, sayfadaki gibi, açan öğeye geri döner. Modal bir katman açıkken
yalnızca kapsamın içi `inert` olur; böylece çevredeki sayfa (bir önizlemenin etrafındaki vitrin, bir panelin
etrafındaki düzenleyici) klavyeyle ve yardımcı teknolojiyle ulaşılabilir kalır. Escape ve dışarı tıklama katmanın
kendisinin tanımladığı gibi çalışır.

## Sık yapılan hatalar

- Tam boy bir çekmece açan içeriğin çevresinde yüksekliği olmayan bir OverlayScope: çekmece kutu kadar uzundur, bu da
  birkaç piksel olabilir. Kutuya bir yükseklik ver.
- Bir zamanlayıcıdan ya da fetch geri çağrısından katman açmak: çağıran bileşen, olay ve belki kutuda odak yoktur; katman
  sayfada açılır. Kapsamı `target` olarak ver (bileşen çalışırken `useContext(OverlayScopeContext)` ile sakla).
- Bir efekt için kutuya `transform` ya da `filter` verip onun zaten kapsam gibi davranmasına şaşırmak: bunlar da sabit
  elementler için kapsayan blok oluşturur; OverlayScope ayrıca katmanları içine yönlendirir.
