`Router`, uygulamanın sayfalarını çizen bileşendir. Önce `createRouter({ routes })` ile rotalarını tanımlarsın (hangi
adres hangi sayfayı gösterir), sonra kök bileşenine bir kez `<Router />` koyarsın. Geçerli rotanın yerleşimlerini,
sayfanın kendisini, yavaş bir gezinme sürerken ince bir ilerleme çubuğunu ve bulunamadı, yasak ve hata ekranlarını
çizer. Eşleştirme kararını vermez; yönlendirici durumunun söylediğini gösterir.

## Ne zaman kullanılır

- Uygulamanın en üstünde, `createRouter(...)` sonrasında bir kez. Bir uygulamada tek `Router` olur.
- Bir yerleşimin sonraki düzeyi koyacağı yerde (kabuğun içindeki sayfa): başka bir Router değil `<Outlet />`.
- URL ile yönetilen yan paneller ya da modallar: adlandırılmış `<Outlet name="aside" />`.

## Nasıl çalışır

Yönlendirici yoksa `Router` "call createRouter() first" hatası fırlatır. Gizli bir ilerleme çubuğu ve ilk outlet
düzeyini (derinlik 0) çizer. Her düzey kendi hata sınırı ve meşgul durumu olan ayrı bir bölgedir:

- Yerleşimler bir kez oluşturulur ve altlarında gezinirken ayakta kalır; yalnızca önceki rotadan farklı olan en derin
  düzey yeniden kurulur. Kabuk durumunu korur (kenar çubuğunun kaydırması, açık menü).
- Bir sayfa ya da yerleşim parçası yüklenirken düzey `aria-busy="true"` olur; 100 ms sonra `skeleton` görünür, 150 ms
  sonra ilerleme çubuğu çıkar. İlk sayfa hazır olmadan önce `loading` gösterilir.
- Bir sayfa hata fırlatır ya da yüklenemezse o düzey "Try again" düğmeli `routeError` gösterir; uygulamanın geri kalanı
  çalışmaya devam eder.
- Her sayfa, eşleşmesinin `params`, `query` ve `meta` prop'larını alır.
- Prop'lar Router oluşturulurken bir kez okunur (reaktif değildir).

## Prop'lar

- `loading` — ilk yüklemede, ilk sayfa hazır olana dek gösterilecek içerik (döndürücü, açılış ekranı).
- `skeleton` — tıklamadan 100 ms sonra sayfa gelmemişse gösterilecek içerik. Rotanın kendi `skeleton` seçeneği
  önceliklidir.
- `notFound` — hiçbir rota eşleşmeyince gösterilen içerik. Verilmezse sade bir "Not found" mesajı çıkar.
  Yönlendiricinin `notFound` seçeneği de bunu belirleyebilir; bu prop onu geçersiz kılar.
- `forbidden` — bir koruyucu rota için `false` döndürünce gösterilen içerik. Varsayılan: "Not allowed".
- `wrap` — `(page, to) => content`: her sayfanın (yerleşimlerin değil) çevresine sarılır. Sayfanın geleceği yerde
  `page()` çağır. `to` rota hedefidir (`path`, `params`, `query`, `meta`). Sayfa geçişleri ya da ortak bir çerçeve için.

## Örnek

```tsx
import { render } from "march";
import { createRouter, Router } from "march/router";
import { Spinner } from "march/ui";

createRouter({
  routes: {
    "/": () => import("./pages/home.tsx"),
    "/users/:id": () => import("./pages/user.tsx"),
  },
  redirects: { "/home": "/" },
});

function App() {
  return (
    <Router
      loading={<Spinner />}
      notFound={<p>Nothing lives here.</p>}
      wrap={(page, to) => <main data-route={to.path}>{page()}</main>}
    />
  );
}

render(() => <App />, document.getElementById("app")!);
```

## Sık yapılan hatalar

- `createRouter()` çağrılmadan `<Router />` çizmek: hata fırlatır.
- İki Router bağlamak: iç içe düzeyler için yerleşimlerde `<Outlet />` kullan.
- Prop'lara sinyal verip değişim beklemek: prop'lar bir kez okunur.
- Koruyucunun yönlendirme mantığını `forbidden`'a koymak: yol döndüren koruyucu yönlendirir; `forbidden` `false` içindir.
