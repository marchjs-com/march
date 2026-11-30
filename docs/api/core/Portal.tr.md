`Portal`, alt öğelerini sayfada **başka bir yere** çizer; ama onlar yazıldıkları bileşenin parçası olarak kalır. Taşınan
yalnızca düğümlerdir; sinyaller, bağlam (tema, dil, sağlayıcılar) ve temizlik hâlâ `<Portal>`'ı içeren bileşene aittir.
Klasik sorunu çözer: `overflow: hidden` ile kesilmemesi, bir `z-index` ile örtülmemesi, ebeveynin `transform`'u ile
ölçeklenmemesi gereken diyalog, menü ya da ipucu.

## Ne zaman kullanılır

- Sayfanın üstünde yüzen şey: diyalog, çekmece, açılır kutu, menü, ipucu, bildirim. `layer` ver.
- Kabuğun uzak bir yerine ait içerik: sayfa, düğmelerini uygulamanın üst çubuğuna koyar. Yeri
  `<PortalTarget name="toolbar" />` ile işaretle, içeriği `<Portal to="toolbar">` ile gönder.
- Elindeki belirli bir öğeye çizmek (canvas katmanı, shadow root sahibi): `mount`.
- Hazır bileşenler (Dialog, Popover, Menu, Tooltip) zaten Portal kullanır; kendin yazmak yerine onları kullan.
- Yazıldığı yerde duran satır içi içerik için Portal gerekmez.

## Nasıl çalışır

`Portal` yerinde `null` döndürür ve bir sarmalayıcı kutuyu (`display: contents`, yani yerleşim kutusu eklemez) hedefine
taşır. Tam olarak bir hedef kipi geçerlidir, öncelik sırası şöyledir:

1. `to="name"`: `<PortalTarget name>` öğesinin içine. Bir hedefi birkaç Portal besleyebilir; `order`'a göre (artan; eşitse
   yerleşme sırası) dizilirler. Hedef henüz yoksa (tembel yüklenen kabuk) içerik bekler ve hedef gelince taşınır; hedef
   giderse içerik de ondan ayrılır.
2. `mount={element}`: o öğeye ya da fragment'a eklenir.
3. Aksi hâlde bir **katman** (varsayılan `"popover"`): ortak bir yığında yeni bir kayıt, bkz. `openLayer`. En son açılan
   katman üsttedir; `dialog`, `drawer`, `palette` ve `lightbox` türleri *modal*'dır: açıkken sayfa ve altındaki katmanlar
   `inert` olur (tıklanamaz, odaklanamaz).

Portal'ı çizen bileşen atıldığında (`<If>` kapanır, rota değişir) kutu kaldırılır ve katman kapanır. Alt öğeler
`props.children` üzerinden okunur, yani canlı kalır.

## Prop'lar

- `children`: taşınacak içerik.
- `layer` (`"popover"` varsayılan, `"menu"`, `"tooltip"`, `"dialog"`, `"drawer"`, `"palette"`, `"lightbox"`, `"toast"`,
  `"fx"`, `"drag"`): katman türü. Bildirimler ve efektler (`fx`, `drag`) her zaman diğerlerinin üstünde kalır.
- `to` (`string`): bir `PortalTarget`'ın adı.
- `order` (`number`, varsayılan `0`): bir hedefin Portal'ları arasındaki sıra.
- `mount` (`Element | DocumentFragment`): belirli bir hedef.
- `target` (`"nearest"` varsayılan, `"page"` ya da bir öğe): yalnızca katmanlar için. Varsayılan olarak katman en yakın
  `<OverlayScope>` içinde açılır (önizleme, panel); böylece oradaki modal tüm uygulamayı engellemez. `"page"` sayfayı
  zorlar; bir öğe kapsamı adlandırır.

## Örnek

```tsx
import { Portal, PortalTarget, If } from "march";

function Shell(props: { children?: unknown }) {
  return <div class="shell">
    <header><PortalTarget name="actions" as="div" label="Page actions" /></header>
    <main>{props.children}</main>
  </div>;
}

function InvoicePage() {
  let $confirm = false;
  return <section>
    {/* these buttons render inside the header's target */}
    <Portal to="actions" order={10}>
      <button on:click={() => { $confirm = true; }}>Delete</button>
    </Portal>
    <If when={$confirm}>
      {/* a modal layer: the page becomes inert while it is open */}
      <Portal layer="dialog">
        <div role="dialog" aria-label="Delete invoice">
          <p>Delete this invoice?</p>
          <button on:click={() => { $confirm = false; }}>Cancel</button>
        </div>
      </Portal>
    </If>
  </section>;
}
```

## Sık yapılan hatalar

- Özgün ebeveynin CSS'inin uygulanmasını beklemek: içerik artık DOM'da başka yerde durur; `.card .tooltip` gibi seçiciler
  eşleşmez.
- Hiç `PortalTarget` yokken `to` kullanıp içeriğin kaybolduğunu sanmak: bekler, ama o adla bir hedef gelene kadar bir şey
  göstermez.
- Modal katmana kapatma yolu ve odak yönetimi vermemek: ikisini de yapan Dialog'u kullan.
- `m:tip` prop'u yetecekken Portal ile kendi ipucunu yazmak.
