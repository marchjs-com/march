`lazy(load, options)`, kendi dosyasında duran bir bileşeni, kodu yalnızca gerektiğinde indirilen bir bileşene çevirir.
`const Chart = lazy(() => import("./SalesChart.tsx"))` yazarsın ve `<Chart />`'ı başka her bileşen gibi kullanırsın.
İlk çizildiğinde March parçayı getirir, bileşenin tam yer kaplayacağı alanda bir yer tutucu gösterir ve gerçek bileşen
gelince onunla değiştirir. Ağır parçalar (grafikler, editörler, haritalar, nadiren açılan pencereler) ilk indirmenin dışında
kalır; ilk sayfa daha erken görünür.

## Ne zaman kullanılır

- Sayfa içindeki ağır ya da nadiren kullanılan bileşen: **lazy**.
- Bütün bir sayfa: gerek yok; rotalar yönlendirici tarafından zaten sayfa başına bölünür ve tüm parçalarıyla önceden
  yüklenir.
- İlk boyamada hep görünen bileşen: normal içe aktar; bölmek yalnızca bir istek ekler.

## Nasıl çalışır

`lazy`, iki ek özellikli bir bileşen döndürür: `preload()` (şimdi indirmeyi başlatır, bileşenin promise'ini verir) ve
`loaded` (geldiyse true). Çizilince beklerken `aria-busy="true"` olan bir `div.m-lazy-slot` yuvası oluşur. Yükleme
`runLoad` üzerinden geçer: `onLoad`'a duyurulur, `march/net` (yeniden deneme, öncelik) kullanılır ve derleme
manifestosuyla içe aktarmanın bütün parçaları birden önceden yüklenir.

- Yuva, `height` ya da `aspect` ile son boyutunu ayırır; bileşen gelince hiçbir şey kaymaz.
- Temalı iskelet (bkz. `placeholder`) yalnızca 100 ms sonra belirir; önbellekteki parça titreme göstermez. 300 ms sonra
  ince bir ilerleme çizgisi çıkar. Bileşen gelince solarak görünür, alt öğeleri sırayla girer (yalnızca transform ve
  opacity; `prefers-reduced-motion`'da kapalı).
- Başarısız yükleme, iskelet görünürken 0,4 sn, 1,2 sn ve 3,6 sn sonra kendiliğinden yeniden denenir. Yine olmazsa sayfa
  bir kez yeniden yüklenir (30 saniye içinde ikinci kez asla); olağan neden, yeni sürümün kaldırdığı eski derlemenin
  parçasıdır. Ancak ondan sonra yuvada "Could not load this part." ve "Try again" düğmesi (`role="alert"`) görünür.
- Bir kez yüklendikten sonra sonraki her çizim eşzamanlıdır: iskelet yok, yuva yok.
- Bileşen, yuvayı çizen sahibin altında oluşur; bağlam ve temizlik her zamanki gibi çalışır.

## Parametreler

- `load` — `() => import("./X.tsx")`. Modülün `default` dışa aktarımı kullanılır; modül zaten bir fonksiyonsa o. Düz bir
  ok fonksiyonu kullan; derleyici ona manifest anahtarını ekler.
- `options.when` — ne zaman başlayacağı: `"immediate"` (varsayılan, ilk çizimde), `"idle"` (ilk boyamadan sonra tarayıcı
  boştayken), `"visible"` (yuva görünüm alanına 300 px yaklaşınca), `"interaction"` (yuvada ilk hover, odak ya da dokunma).
- `options.placeholder` — beklerken iskelet: `"block"` (varsayılan), `"text"`, `"card"`, `"table"`, `"chart"`, `"form"`,
  `"none"` ya da kendi çıktın için `(props) => node` fonksiyonu.
- `options.height` / `options.aspect` — ayrılan boyut: CSS uzunluğu (`"16rem"`) ya da oran (`"16 / 9"`).
- `options.pick` — `default` yerine kullanılacak adlandırılmış dışa aktarım:
  `lazy(() => import("march/charts"), { pick: "LineChart" })`.
- `options.retries` — otomatik yeniden deneme sayısı (varsayılan 3; 0 hatayı hemen gösterir, sayfa yenilemesini atlar).
- `options.fallback` — kullanımdan kalkmış; fonksiyonlu `placeholder` kullan.

## Dönüş değeri

`.preload()` ve `.loaded` taşıyan `(props) => node` bileşeni.

## Örnek

```tsx
import { lazy } from "march/lazy";

// the chart code is a separate chunk, fetched when the placeholder scrolls near the viewport
const SalesChart = lazy(() => import("./SalesChart.tsx"), { when: "visible", placeholder: "chart", height: "16rem" });
const Editor = lazy(() => import("./Editor.tsx"), { when: "interaction", placeholder: "card", height: "20rem" });

function Report(props: { rows: number[] }) {
  return (
    <section>
      <SalesChart rows={props.rows} />
      {/* warm the editor up when the pointer approaches the button */}
      <button on:pointerenter={() => Editor.preload()}>Open editor</button>
      <Editor />
    </section>
  );
}
```

## Sık yapılan hatalar

- Uzun bir bileşen için `height`/`aspect` vermemek: bileşen gelince sayfa zıplar. Yeri ayır.
- Başka yerde statik içe aktardığın bileşeni `lazy` ile sarmak: parça hiç bölünmez.
- Kullanıcının mutlaka görmesi gereken şey için `when: "interaction"`: dokunmadıkça hiçbir şey yüklenmez.
