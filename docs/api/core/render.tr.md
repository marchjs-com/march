`render(fn, container)` bir March uygulamasını başlatır: `fn`'i **bir kez** çağırır, döndürdüğünü `container`'a koyar ve her
şeyi geri kaldıran bir fonksiyon verir. March'ı sayfaya bağlayan tek satırdır; genellikle `main.jsx` içindedir. Aynı
fonksiyon mevcut bir sayfaya küçük bir widget'ı, shadow root içinde bir önizlemeyi ya da testte bir bileşeni de bağlar.

## Ne zaman kullanılır

- Uygulamanın giriş noktası: `render(() => <App />, document.getElementById("app"))`.
- March'ı sunucuda çizilmiş mevcut bir sayfanın bir köşesine bağlamak.
- Test ve önizlemeler: bağla, doğrula, dönen kaldırıcıyı çağır.
- Sayfanın üstünde bir şey göstermek (diyalog, bildirim): ikinci bir `render` değil, `<Portal>` ya da `openLayer`.
- Uygulama çalışırken bir yerin içeriğini değiştirmek: `<If>` / `<Switch>`; `render` en dıştaki bağlama içindir.

## Nasıl çalışır

1. March argümanları denetler (yalnızca geliştirme sürümlerinde): `container` bir DOM öğesi, belge parçası (fragment) ya da
   shadow root, `fn` bir fonksiyon olmalıdır. Aksi hâlde anlaşılır iletiyle `TypeError` fırlatır.
2. Bağlanan aralığı işaretlemek için container'a iki yorum düğümü (`<!--march-->` ve `<!--/march-->`) eklenir.
   Container'ın mevcut çocukları **silinmez**; `render` onların ardına ekler.
3. Yeni bir tepkisel **kök** yaratılır (`createRoot`; bir sahip varsa onun çocuğu) ve `fn()` içinde bir kez çalışır.
   Dönen değer (düğümler, metin, diziler, canlı fonksiyonlar) bitiş işaretinin önüne eklenir. Bundan sonra yalnızca
   bağlamalar çalışır: `fn`'i bir daha çağıran olmaz.
4. Container bir belgedeyse orada yetkilendirilmiş bir olay dinleyici kökü kurulur; böylece `onClick` biçimli işleyiciler
   çalışır. Ayrık bir container ya da shadow root olayları öğelerin kendisinde işler.

Dönüş değeri **kaldırıcıdır**. Çağırmak tüm ağacı atar (her temizlik, effect ve dinleyici çalışır), işaretler arasındaki
düğümleri kaldırır (çıkış geçişi olan öğeler önce onu bitirir) ve işaretleri siler. İki kez çağırmak zararsızdır.

## Parametreler

- `fn` (`() => unknown`): gösterilecek şeyi döndürür: JSX, düğüm, metin ya da bunların dizisi. Bir kökün içinde bir kez
  çalışır; içindeki `onCleanup`, `provide` ve sorgular bağlanan ağaca aittir.
- `container` (`Element | DocumentFragment | ShadowRoot`): bağlanacak yer. `null` ya da `undefined` (örneğin
  `getElementById` bir şey bulamadı) geliştirmede hata fırlatır.

## Dönüş değeri

`() => void`: bağlamayı kaldırır ve temizler.

## Örnek

```tsx
import { render } from "march";
import { Button } from "march/ui";

function App() {
  let $count = 0;
  return <main>
    <h1>Counter</h1>
    <Button variant="primary" on:click={() => { $count++; }}>Clicked {$count} times</Button>
  </main>;
}

const stop = render(() => <App />, document.getElementById("app"));

// later, for example when a host page removes the widget
stop();
```

## Sık yapılan hatalar

- Fonksiyon yerine öğeyi vermek (`render(<App />, el)`): `fn` `() => <App />` olmalıdır; yoksa bileşen kök oluşmadan önce
  yaratılır ve ona sahip çıkan olmaz.
- Aynı container'a iki kez bağlamak: iki ağaç da kalır; birincinin kaldırıcısını sakla ve yeniden bağlamadan önce çağır.
- `render`'ın container'ı temizlemesini beklemek: statik içerik ("Yükleniyor…" yer tutucusu) kalır; kendin sil ya da
  uygulamanın değiştireceği bir düğümün içine koy.
- Testlerde kaldırıcıyı unutmak: effect'ler ve dinleyiciler sonraki teste taşar.
