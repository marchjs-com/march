`createRouter` uygulamanın yönlendiricisini başlatır. Ona bir rota tablosu verirsin (hangi adres hangi sayfayı
gösterir); o da tarayıcının adres çubuğunu dinlemeye başlar: geçerli adresi okur, eşleşen sayfayı (ve düzenlerini)
yükler, canlı `path()`, `params()` ve `query()` sinyallerini güncel tutar. Kendisi hiçbir şey çizmez: sayfaları
`<Router />` ile çizer, gezinmeyi `navigate()` ya da `<Link>` ile yaparsın.

## Ne zaman kullanılır

Birden çok sayfası olan uygulamada, açılışta bir kez. Adresi olmayan tek görünümlü bir bileşenin buna ihtiyacı yoktur.
Sayfa başına tek yönlendirici vardır: ikinci bir `createRouter()` (sıcak yenileme, test) birincisini kapatıp yerini
alır. Sayfanın adresine dokunmaması gereken bir yönlendirici için (önizleme paneli, başka uygulamanın içindeki bileşen,
test) `history: memoryHistory()` ver.

## Nasıl çalışır

- `routes` bir nesnedir `{ "/users/:id": loader }` ya da `{ path, … }` tanımlarından oluşan bir liste. Fonksiyon değer
  bir **yükleyicidir** (`() => import("./user.tsx")`): sayfa ilk gerektiğinde indirilir. Daha fazlası için nesne
  biçimini kullan: `{ component, load, layouts, meta, title, preload, head, skeleton, keep }`. `component` doğrudan bir
  bileşen, `load` bir yükleyici, `layouts` sayfayı saran düzenlerin yükleyicileri, `keep: true` yalnızca param
  değişince sayfayı canlı tutar. Rotalar en belirli olan kazanacak şekilde sıralanır (`/users/new`,
  `/users/:id`'den önce gelir).
- `mode`: `"history"` (varsayılan) gerçek adresler kullanır (`/app/users/7`). Sayfanın adresi değiştirilemiyorsa
  (`file://`, korumalı iframe) kendiliğinden aynı rotalarla hash adreslerine (`#/users/7`) geçer. `"hash"` her zaman
  `#/…` kullanır. `history` verilirse sayfanın adresine hiç dokunulmaz.
- `base`: rotaların altında durduğu klasör. Varsayılan `"auto"` (`<base href>`, yoksa `march build`'in yazdığı,
  yoksa giriş betiğinin klasörü); ya da `"/app"` gibi bir yol.
- `redirects`: `{ "/old/:id": "/new/:id" }`. Paramlar taşınır; geçmiş kaydı değiştirilir.
- `guard(to)`: her sayfa gösterilmeden önce çalışır. `false` döndürürsen engeller (ilk yüklemede "Not allowed"
  görünümü, sonrasında gezinme iptal olur), bir yol metni döndürürsen oraya yönlendirir, başka her şey izin demektir.
  Sayfalar ve düzenler kendi `guard`'larını da dışa aktarabilir.
- `notFound` (bilinmeyen adreslerin sayfası), `title(to)` (belge başlığı), `scroll` (varsayılan açık: yeni sayfa
  üstten başlar, Geri eski konumu geri getirir), `prefetch` (`"idle"` varsayılan ya da `"none"`) ve `outlets`
  (adlandırılmış outlet'lerin rota tabloları, bkz. `Outlet`).
- `{ navigate, back, routes, dispose }` döndürür. `routes` derlenmiş, sıralı rotalardır; `matchRoute`'a verilebilir.

## Örnek

```tsx
import { render } from "march";
import { createRouter, Router, Link } from "march/router";

createRouter({
  routes: {
    "/": () => import("./pages/home.tsx"),
    "/users/:id": () => import("./pages/user.tsx"),
    "/admin": { load: () => import("./pages/admin.tsx"), meta: { role: "admin" }, title: "Admin" },
  },
  redirects: { "/people/:id": "/users/:id" },
  // send visitors without the role to the sign-in page
  guard: (to) => (to.meta.role === "admin" && !isAdmin() ? "/sign-in" : true),
  notFound: () => <p>No such page.</p>,
});

render(() => (
  <div>
    <nav><Link href="/" exact>Home</Link> <Link href="/admin">Admin</Link></nav>
    <Router loading={<p>Loading…</p>} />
  </div>
), document.getElementById("app")!);
```

## Sık yapılan hatalar

- `"/users": { component: () => import(...) }` yazmak: `component` bir bileşendir, yükleyici değil. Tembel sayfa için
  `load` kullan ya da yükleyiciyi doğrudan değer olarak ver.
- `createRouter()`'ı `render()`'dan sonra çağırmak: `<Router />` "call createRouter() first" hatası verir.
- `guard` içinde yavaş iş yapmak: her gezinmede çalışır ve sayfayı geciktirir.
