`ErrorPage`, uygulama sayfa için bir hata yükselttiğinde sayfa içeriğinin yerine tam sayfa hata gösteren bir sarmalayıcıdır.
Sayfanın normalde çizildiği yere koy; sayfa hatası olmadığı sürece alt öğelerini çizer, hata toplayıcı bir tane
ayarlayınca onların yerine iletiyi, hata kodunu ve bir Kapat düğmesini (hata bir yeniden deneme eylemi taşıyorsa ayrıca
"Try again" düğmesini) içeren bir kutu çizer.

## Ne zaman kullanılır

- Ana içerik / yönlendirici çıkışının çevresinde: `<ErrorPage><Outlet /></ErrorPage>`; böylece ölümcül ya da oturum
  hatası bozuk bir ekran bırakmak yerine sayfanın yerini alır. `"page"` kuralının arkasındaki gösterim budur.
- Bir forma ya da karta ait hatalar: `ErrorInline`. Kısa, geçici hatalar: varsayılan toast.
- Farklı bir görünüm: gösterimi `errors.display("page", fn)` ile değiştir ve `errors.page()`'den kendi bileşenini çiz.

## Nasıl çalışır

`ErrorPage`, `errors.page` sinyalini okur. `"page"` kuralı (ve `fatal` hatalar için yerleşik kural) onu hatayla ayarlar;
`errors.clear("page")` boşaltır. Bileşen bir fonksiyon döndürür, bu yüzden sinyal değişince yeniden çizilir:

- Hata yoksa: `children` (vermediysen hiçbir şey).
- Hata varsa: `role="alert"` taşıyan bir `div.m-error.m-error-page` (belirdiğinde ekran okuyucular duyurur); başlık olarak
  `errors.message(error)`'dan kullanıcıya dönük metin, hata `code`'u ve varsa HTTP `status`'unu içeren soluk bir satır
  (`HTTP_503 · 503`) ve sayfa hatasını temizleyip alt öğeleri yeniden gösteren bir **Close** düğmesi.
- `error.context.retry` bir fonksiyonsa **Try again** düğmesi çıkar; hatayı temizler ve fonksiyonu çağırır. Toplayıcı
  bunu senin yerine eklemez: örnekteki gibi yakalarken kendin koy.

Metinler ("Try again", "Close") March çevirilerinden geçer; uygulamanın diline uyar.

## Prop'lar

- `children` — sayfa hatası yokken gösterilen sayfa içeriği. Varsayılan: hiçbir şey.

## Örnek

```tsx
import { errors, ErrorPage } from "march/errors";
import { Outlet } from "march/router";
import { net } from "march/net";

errors.install();
errors.rule({ type: "server" }, "page");               // server failures take over the page

async function loadReport() {
  try { return await net.get("/api/report", { report: false }); }
  catch (e) {
    // the retry function makes the page show a "Try again" button
    errors.capture(e, { context: { retry: loadReport } });
  }
}

export function Shell() {
  return <main>
    <ErrorPage>
      <Outlet />
    </ErrorPage>
  </main>;
}
```

## Sık yapılan hatalar

- Düzenin parçası olmayan bir yere (ek bir panel) koymak: hata yalnızca alt öğelerinin yerini alır; sayfa alanını sarmala.
- `context.retry` olmadan "Try again" beklemek: düğmeyi yalnızca oradaki fonksiyon değeri açar.
- Alan hataları için kullanmak: onlar `ErrorInline`'ın işidir (`context.target` ile `"inline"` kuralı).
