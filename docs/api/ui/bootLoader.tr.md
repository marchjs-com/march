`bootLoader`, JavaScript'in çalışmasından önce `index.html`'in gösterdiği statik yükleniyor ekranını kaldırır. Bir
March uygulamasının `index.html`'i (`march gen`'in yazdığı) içinde bir dönen gösterge bulunan
`<div id="m-boot" class="m-boot" role="status" aria-label="Loading">` içerir; böylece paket inerken kullanıcı boş
bir sayfa görmez. Uygulama çizildikten sonra bu ekranın gitmesi gerekir: `bootLoader.done()` onu soldurur ve sonra
siler.

## Ne zaman kullanılır

`render(...)` uygulamanı sayfaya koyduktan hemen sonra bir kez çağır. Bir bileşen değildir ve uygulamanın içindeki
yükleniyor durumlarıyla ilgisi yoktur: onlar için **Loader**, **Skeleton** ya da **Spinner** kullan. Önceden çizilmiş
(prerender) bir sayfanın buna ihtiyacı yoktur: prerender aracı yazdığı HTML'den `#m-boot`'u zaten çıkarır; o zaman
`done()` yalnızca `false` döndürür.

## Parametreler

`bootLoader.done(options?)` isteğe bağlı tek bir nesne alır:

- `id` — açılış öğesinin id'si. Varsayılan `"m-boot"`; yalnızca `index.html`'in başka bir id kullanıyorsa değiştir.
- `fade` — öğe kaldırılmadan önce beklenecek milisaniye. Varsayılan `250`; tema CSS'indeki `.m-boot` saydamlık geçişiyle
  aynıdır. `0` öğeyi bir sonraki turda kaldırır.

## Dönüş değeri

Öğe bulunup kaldırılmaya başlandıysa `true`; böyle bir öğe yoksa (zaten kaldırılmış, prerender edilmiş sayfa ya da
sunucu gibi DOM'suz bir ortam) `false`. Tekrar çağırmak güvenlidir.

## Nasıl çalışır

Öğeye `m-boot-done` sınıfını ekler (saydamlık 0'a iner, öğe tıklama almaz), ekran okuyucular "Loading" demeyi bıraksın
diye `aria-hidden="true"` yazar ve bir zamanlayıcıyla `fade` milisaniye sonra öğeyi siler.

## Örnek

```tsx
import { render } from "march";
import { bootLoader } from "march/ui";
import { App } from "./app";

render(() => <App />, document.getElementById("app")!);
// the app is on the page: fade the static boot screen out and remove it
bootLoader.done();
```

## Sık yapılan hatalar

- `render`'dan önce çağırmak: açılış ekranı kaybolur ve uygulama çizilene kadar kullanıcı boş bir sayfa görür.
- Async bir başlangıçta ilk `await`'ten sonra çağırmak: ekran o ana kadar kalır, bu genellikle istenen şeydir; ama
  `await` hata verebiliyorsa `done()`'ı bir `finally` içinde çağır ki hata sayfası açılış ekranının arkasında kalmasın.
- `#m-boot`'u elle biçimlemek ya da silmek: tema `.m-boot`'u zaten soldurur; `done()` ikisini uyumlu tutar.
