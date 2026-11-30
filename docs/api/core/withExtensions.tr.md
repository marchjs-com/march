`withExtensions(use, render)`, `render`'ı çalıştırır ve bir eklenti listesini **yalnızca onun içinde yaratılan bileşenlere**
uygular. Genel `extend` / `intercept` bir bileşeni uygulamanın her yerinde değiştirir; bu, kapsamlı sürümdür: "sayfanın bu
bölümünde her Button varsayılan olarak küçük olsun ve tıklamaları bildirsin", sayfanın kalanı etkilenmesin. JSX biçimi, bu
fonksiyonu çağıran `<Extensions use={…}>` bileşenidir.

## Ne zaman kullanılır

- Uygulamanın kalanından farklı varsayılan, izleme ya da davranış isteyen bir sayfa bölümü, bir rota, önizleme ya da
  widget.
- Ayarlarını ana uygulamaya sızdırmaması gereken kitaplık kodu.
- Bir eklentiyi yalnızca tek çizim için etkinleştirmek isteyen testler.
- Uygulama genelinde değişiklik için: açılışta `extend` / `intercept`.
- Tek örnek için: prop'ları doğrudan ver ya da `m:extend` ile çık/gir.

## Nasıl çalışır

`withExtensions`, listeyi güncel sahibin bağlamında tutulan bir **kapsama** kaydeder ve `render()`'ı hemen çağırır. Altında
yaratılan her bileşen, şimdi ya da sonra (tembel dal, açılan `<If>`), genel olanlara ve üst üste binen dış
`withExtensions` kapsamlarına ek olarak kapsamın eklentilerinden de geçer. Kardeşler ve kapsam dışında çizilenler onu
görmez. Kapsam, onu çağıran sahiple (bileşen ya da dal) biter.

- `use`'daki her öğe ya bir eklentidir (`defineExtension(...)`; kendi `target`'ına uygulanır, varsayılan `"*"`) ya da
  `[Button, smallButtons]` ya da `[inside(Card, Badge), track]` gibi `[target, extension]` çiftidir. Düz tanım nesnesi de
  kabul edilir ve senin için tanımlanır.
- `use`, listeyi (ya da `null`) döndüren bir fonksiyon da olabilir. Bir bileşen yaratıldığında her seferinde okunur; sonradan yaratılanlar güncel
  listeyi görür, zaten yaratılmış bileşenler yaratıldıkları hâlle kalır.
- Çizimin en üstte döndürdüğü canlı fonksiyon (bölge) de burada yaratılır; sonradan çizdikleri de kapsamın içindedir.
- Hata fırlatan eklenti atlanır; sayfayı bozmaz.

## Parametreler

- `use` (`readonly (Extension | [ExtensionTarget, Extension])[] | () => list | null | undefined`): uygulanacak eklentiler.
- `render` (`() => T`): içeriği yaratır. Hemen, bir kez çalışır.

## Dönüş değeri

`T`: `render`'ın döndürdüğü her şey (düğümler ya da canlı bir bölgenin düğümleri).

## Örnek

```tsx
import { withExtensions, defineExtension } from "march";
import { Button } from "march/ui";

// an extension that makes buttons small unless the instance says otherwise
const compact = defineExtension({
  name: "compact-buttons",
  target: Button,
  props: (p) => ({ size: p.size ?? "sm" }),
});

function Sidebar() {
  // only the buttons inside the sidebar are small
  return withExtensions([compact], () => (
    <aside>
      <Button>Rename</Button>
      <Button variant="danger">Delete</Button>
    </aside>
  ));
}
```

## Sık yapılan hatalar

- Eklentilerin, `render` döndükten sonra alt ağacının dışından yaratılan bileşenlere ulaşmasını beklemek: yalnızca içeride
  yaratılanlar sayılır.
- Yerel olması gereken şey için genel `extend` kullanmak: diğer kapsamlar dahil tüm uygulamayı etkiler.
- Sahipsiz çağırmak (modülün en üstü): geliştirme sürümleri "provide() needs a component or root" hatası fırlatır;
  bir bileşen ya da `render` içinde çağır.
- `"*"` hedeflerinin geri çağrı ya da çizimi değiştiremeyeceğini unutmak: bunun için adlandırılmış bileşenlerle
  `intercept` kullan.
