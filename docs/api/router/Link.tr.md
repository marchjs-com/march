`Link`, yönlendiricinin bağlantısıdır: tarayıcıyı yeniden yüklemeden uygulamanın sayfaları arasında gezinen bir `<a>`.
Bağlantıdan beklenenleri korur (gerçek `href`, yeni sekmede açma, adresi kopyalama, orta tık) ve bir uygulamanın
ihtiyacını ekler: geçerli sayfa olarak işaretlenir, hedef sayfayı tıklamadan önce indirir, gezinme yavaşsa küçük bir
dönen gösterge çıkarır.

## Ne zaman kullanılır

- Uygulamanın başka bir sayfasına bağlantı: **Link**.
- Başka bir siteye, `mailto:`'ya ya da `#fragment`'e bağlantı: `Link` kullanabilirsin, bunları tarayıcıya bırakır; ama
  düz `<a>` aynı şeyi söyler.
- Düğme gibi görünmesi gereken bağlantı: `<Button href="/start">` (uygulama içinde bir `Link` çizer).
- Bir şey olduktan sonra gitmek (kayıt bitti): koddan `navigate()`.

## Nasıl çalışır

`Link` tek bir `<a>` çizer ve bir kez döndürür; yalnızca rotaya bağlı öznitelikler reaktiftir.

- `href` kayıtlı bir rotadır (`pages.d.ts` varsa tip denetimli), istersen `?query` ve `#hash` ile; ya da onu döndüren bir
  fonksiyon (``href={() => `/users/${$id}`}``) ve sinyalleri değişince yeniden okunur. Yazılan `href` özniteliği geçerli
  adrese göre göreli yazılır (`../flow`); böylece her tabanda ve yeni sekmede doğru çalışır (hash kipinde `#/flow`).
- Etkin durum: geçerli yol bağlantının yoluna eşitse, varsayılan olarak altındaysa da (`/users`, `/users/7`'de etkin)
  bağlantı `aria-current="page"` ve `active` sınıfını alır. `exact` bunu kapatır (`/` için gerekir). Sorgu yok
  sayılır. Senin verdiğin `aria-current` önceliklidir.
- Tıklama `navigate()` ile istemcide gezinir. Şu durumlarda tarayıcıya bırakılır: olay zaten işlenmişse
  (`defaultPrevented`), ana düğme dışında bir fare düğmesi, Ctrl/Cmd/Shift/Alt ile tık, `target="_blank"` ya da `href`
  uygulamanın dışındaysa (şema, `//host`, `#fragment`).
- `replace` geçmişe yeni kayıt eklemek yerine geçerliyi değiştirir. `modal` sayfayı geçerli olanın üstünde
  `<Outlet name="modal" />` içinde açar. `outlet="aside"` hedefi sayfa yerine o adlandırılmış outlet'te açar
  (`?~aside=/path`).
- `prefetch` (eski adı `preload`) hedef sayfanın ne zaman indirileceğini (çalıştırılmaz) belirler: `"hover"`
  (varsayılan; fare üzerine gelince ve klavye odağında), `"visible"` (görünüme girince), `"idle"` (tarayıcı
  boşalınca) ya da `"none"`. Kullanıcıda Save-Data açıksa ya da bağlantı yavaşsa hiçbir şey indirilmez.
- Bu bağlantının sayfasına gezinme 150 ms'den uzun sürerse bağlantı `aria-busy="true"` alır (stil dosyası dönen
  gösterge çizer).
- Diğer tüm prop'lar (`class`, `title`, `data-*`, `on:…`) `<a>`'ya geçer. Kendi `onClick`, `onFocus` ve
  `onPointerenter`'ın önce çalışır, ardından Link'in işi gelir: `onClick`'inde `preventDefault()` çağırmak o tıkta
  yönlendiriciyi devre dışı bırakır.

## Örnek

```tsx
import { Link } from "march/router";

function Sidebar(props: { projects: { id: number; name: string }[] }) {
  return <nav>
    {/* exact: "/" would otherwise be active on every page */}
    <Link href="/" exact>Home</Link>
    <Link href="/projects">Projects</Link>
    <For each={props.projects}>{(p) =>
      // a live href, preloaded as it scrolls into view
      <Link href={() => `/projects/${p().id}`} prefetch="visible">{p().name}</Link>}
    </For>
    {/* the photo opens as a modal over this page */}
    <Link href="/photos/3" modal>Photo</Link>
  </nav>;
}
```

## Erişilebilirlik

Gerçek bir bağlantıdır: odaklanır, Enter ile etkinleşir, bağlantı olarak okunur; `aria-current="page"` ekran
okuyuculara hangisinin geçerli sayfa olduğunu söyler. Yalnızca ikonlu bağlantılara `aria-label` ver.

## Sık yapılan hatalar

- İç sayfalar için `<a href="/users">` kullanmak: tüm uygulamayı yeniden yükler. `Link` kullan.
- Ana sayfa bağlantısında `exact` unutmak: her sayfada "geçerli" görünür.
- `href`'e sorgu yazıp `active`'e etki etmesini beklemek: yalnızca yol karşılaştırılır.
- ``href={`/users/${$id}`}`` yazıp güncellenmesini beklemek: şablon `$id`'yi bir kez okur. Fonksiyon ver.
