`PortalTarget`, uygulamanın her yerinden gelen `<Portal to="name">` içeriğinin çizildiği sayfadaki **adlandırılmış bir
yeri** işaretler. Alıcı uçtur: uygulama kabuğu üst çubuğuna `<PortalTarget name="actions" />` koyar; her sayfa kendi
düğmelerini oraya, kabuk hangi sayfanın açık olduğunu bilmeden gönderebilir.

## Ne zaman kullanılır

- Sayfaların doldurduğu yuvaları olan kabuk: üst çubuk eylemleri, yan panel, alt çubuk, ekmek kırıntısı satırı.
- Durumunu tutan bileşenden farklı bir DOM yerinde durması gereken içerik.
- Yüzen katmanlar (diyalog, menü, bildirim) için hedef gerekmez; `<Portal layer=…>`'ın kendi yığını vardır.
- İçerik hep aynı bileşen alt ağacındaysa sıradan alt öğeler daha basittir.

## Nasıl çalışır

`PortalTarget`, `m-portal-target` sınıfı ve `data-portal-target="name"` özniteliği olan tek bir öğe (varsayılan `div`)
çizer ve onu `name` altında bir sinyal olarak bir tabloya kaydeder. `<Portal to="name">` bu sinyali izler: öğe varsa
içeriğini oraya taşır, yoksa içerik bekler.

- **Aynı adlı iki hedef** varsa en son yerleşen kullanılır; o gidince, hâlâ belgedeyse öncekine dönülür.
- Hedefi çizen bileşen atıldığında hedefin kaydı silinir ve ona bakan Portal'lar yeni hedef gelene kadar içeriklerini
  sayfadan geri çeker.
- Birkaç Portal'ın içeriği `order` prop'una, sonra yerleşme sırasına göre dizilir.
- Tanımadığı prop'lar (`id`, `style`, `data-*`, `aria-*`…) öğenin üzerine yazılır.

## Prop'lar

- `name` (`string`, zorunlu): Portal'ların `to` içinde kullandığı ad.
- `as` (`string`, varsayılan `"div"`): öğenin etiketi, örneğin `"nav"` ya da `"aside"`.
- `class` (`string`): `m-portal-target`'ın yanına ek sınıflar.
- `label` (`string`): öğeye `aria-label` olarak yazılır; `nav` / `aside` gibi bölgelere etiket ver.

## Örnek

```tsx
import { PortalTarget, Portal } from "march";

function AppShell(props: { children?: unknown }) {
  return <div class="app">
    {/* pages can send controls into this bar */}
    <PortalTarget name="top-actions" as="nav" label="Page actions" class="top-actions" />
    <main>{props.children}</main>
  </div>;
}

function ReportPage() {
  return <article>
    <h1>Report</h1>
    <Portal to="top-actions">
      <button on:click={() => window.print()}>Print</button>
    </Portal>
  </article>;
}
```

## Sık yapılan hatalar

- `Portal`'da farklı ad kullanmak (`to="topActions"` ve `name="top-actions"`): içerik sessizce sonsuza dek bekler.
- Aynı adı bilerek iki yerde yerleştirip ikisinin de içeriği göstermesini beklemek: yalnızca en sonuncu gösterir.
- Kabuk çizilmeden, kurulum sırasında `portalTarget(name)` ile öğeyi eşzamanlı okumak: kabuk yerleşene kadar `null`'dır;
  `effect` içinde oku.
