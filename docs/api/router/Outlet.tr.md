`Outlet`, bir düzenin içinde sayfanın sonraki katmanının geleceği boşluğu işaretler. Bir rotanın sayfasını saran düzenler
olabilir (üst çubuk ve kenar menüsü olan uygulama kabuğu); her düzen sayfanın ya da sonraki düzenin yeri olan noktada
`<Outlet />` çizer. `name` verilirse ikinci tür bir outlet olur: içeriğini URL'nin seçtiği, ana sayfadan bağımsız açılan
bir ekran bölgesi (yan panel, modal).

## Ne zaman kullanılır

- Bir düzen "rotanın geri kalanını" göstermeli: `<Outlet />`. (Düzen aynı içeriği `props.children` olarak da alır;
  eski düzenler böyle yazılır.)
- Durumu adreste olması gereken (yenilemeye dayanan, paylaşılabilen) yan panel ya da ayrıntı bölmesi:
  `<Outlet name="aside" />` ve `openOutlet("aside", "/users/7")`.
- Geçerli sayfanın üstünde açılan sayfa (fotoğraf, ayarlar sayfası): `<Outlet name="modal" />` ve
  `navigate(to, { modal: true })` ya da `<Link modal>`.
- Bir sinyale göre bileşen göstermek için değil: onun için `<If>` ya da `<Show>`.

## Nasıl çalışır

- Düz `<Outlet />` bir düzenin içinde olmalıdır, yoksa "`<Outlet/>` outside a layout" hatası verir. Düzenler bir kez
  bağlanır ve altındaki rota değişirken canlı kalır; yalnızca değişen en derin katman yeniden kurulur. Her katmanın kendi
  hata sınırı (ileti ve yeniden dene) ve meşgul durumu (`aria-busy`) vardır; sayfa yüklenirken çevresindeki düzen
  kullanılabilir kalır.
- Adlandırılmış outlet'ler `createRouter({ outlets: { aside: { "/users/:id": loader } } })`'dan gelir. Hedef URL'de
  `?~aside=/users/7` sorgu anahtarında durur; `openOutlet("aside", null)` kapatır. Sayfa bileşeni
  `{ params, query, meta, close }` alır; `close()` outlet'i boşaltır.
- Modal outlet tablo istemez: kullanıcının `modal: true` ile gittiği rotayı gösterir, arkadaki sayfa açıldığı sayfa
  olarak kalır. Geri (ya da `closeModal()`) kapatır; modal adresine doğrudan giriş ya da yenileme onu normal tam
  sayfa olarak gösterir.
- `empty`, adlandırılmış outlet'in içeriği olmadığında gösterdiğidir. Adlandırılmış outlet'in `children`'ı bir
  sarmalayıcıdır `(page, close) => node`; örneğin sayfayı bir `Dialog`'a koymak için.
- Adlandırılmış outlet kodu tembel yüklenir, yalnızca `name` kullanılan yerde.

## Örnek

```tsx
import { Outlet, Link, openOutlet } from "march/router";
import { Dialog } from "march/ui";

// pages/_layout.tsx: the shell stays mounted while the page below it changes
export default function Layout() {
  return <div class="shell">
    <header><Link href="/">Home</Link></header>
    <main><Outlet /></main>
    {/* a side panel driven by ?~aside=/users/7 */}
    <aside><Outlet name="aside" empty={<p>Pick a user</p>} /></aside>
    {/* the modal route, wrapped in a dialog; close() goes back */}
    <Outlet name="modal">{(page, close) => <Dialog open onClose={close}>{page()}</Dialog>}</Outlet>
  </div>;
}

const showUser = (id: number) => openOutlet("aside", `/users/${id}`);
```

## Sık yapılan hatalar

- `<Outlet />`'u düzen dışındaki normal bir bileşende kullanmak: hata verir.
- `"modal"` dışındaki adlandırılmış outlet için `outlets` tablosunu yazmamak: hedef hiçbir rotayla eşleşmez.
- Düzende hiç `<Outlet />` çizmemek (ve `children` kullanmamak): sayfa asla görünmez.
