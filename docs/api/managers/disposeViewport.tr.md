`disposeViewport()` görünüm alanı yöneticisinin eklediği tüm dinleyicileri (medya sorguları, `resize`, `online` /
`offline`, `visibilitychange`, veri tasarrufu ipucu) ve güvenli alanları okumak için kullandığı gizli öğeyi kaldırır.
`viewport()`'un ya da bir `when:` özniteliğinin sonraki kullanımı yeni bir örnek başlatır.

## Ne zaman kullanılır

- Testlerde, bir vakanın taklit ettiği pencere boyutu ya da medya durumu sonrakine taşınmasın diye.
- Uygulama bir ev sahibi sayfadan kaldırılırken (başkasının sitesine gömülü widget).
- Kırılma noktalarını ya da `dark` kaynağını değiştirmek için `configureViewport(...)` kullanın; o sizin için kapatır.

## Nasıl çalışır

`viewport()` ekran ve ortam sinyallerinin uygulamadaki tek kaynağıdır; `defineManager` ile tembel oluşturulur. Her sinyal
(`width()`, `online()`, `dark()` vb.) ilk okunduğunda dinlemeye başlar ve her dinleyici geri alınabilecek şekilde
kaydedilir. Kapatmak bu geri alma fonksiyonlarının hepsini çalıştırır, güvenli alan sondasını (`fx` katmanına konan
görünmez `<div>`) kaldırır, örneği unutur ve `managers` kanalında `viewport:dispose` yayımlar.

Yöneticinin bir sürüm sinyali vardır; `viewport()` üzerinden okuyan bağlamalar yeniden çalışıp yeni örneğe bağlanır.
`when:mobile`, `when:dark` ve diğer `when:` bayrakları `viewport().flag(name)`'i bir etki içinde okuduğundan kapatmadan
sonra taze durumu kendiliğinden alır.

`container(el)` ile üretilen kap boyutları kendi `ResizeObserver`'ını taşır; o, onu oluşturan bileşenle birlikte durur,
`disposeViewport` ile değil.

## Dönüş değeri

`void`.

## Örnek

```tsx
import { viewport, configureViewport, disposeViewport } from "march/managers";

afterEach(() => disposeViewport());

test("a custom breakpoint set", () => {
  configureViewport({ breakpoints: { xs: 0, sm: 500, md: 700, lg: 900 } });
  expect(typeof viewport().up("lg")).toBe("boolean");
});

// in the app, <aside when:desktop>…</aside> keeps working across a dispose
```

## Sık yapılan hatalar

- Saklanmış `const vp = viewport()` değerini `disposeViewport()` sonrası kullanmak: dinleyicileri gitti, sinyalleri artık
  güncellenmez.
- Değerleri "tazelemek" için çağırmak. Sinyaller zaten kendiliğinden güncellenir; kapatma yıkım içindir.
