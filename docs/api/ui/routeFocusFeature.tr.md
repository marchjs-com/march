`routeFocusFeature`, `features={{ routeFocus: … }}`'un arkasındaki hazır düzen özelliğidir. Tek sayfalık bir uygulamada
tarayıcı gezinmede sayfayı yeniden yüklemez; klavye ve ekran okuyucu kullanıcıları yeni bir sayfanın geldiğini fark
etmez, odakları da bastıkları bağlantıda, eski içeriğin bir yerinde kalır. Bu özellik bunu düzeltir: her yol
değişiminden sonra odağı düzenin `<main>`'ine taşır ve yeni belge başlığını okutur. Varsayılan `Layout`'ta açıktır.

## Ne zaman kullanılır

- Bir Layout içinde March yönlendiricisini kullanan her uygulama: açık tut.
- Yalnızca gezinmede odağı kendin yönetiyorsan kapat (`features={{ routeFocus: false }}`); örneğin açılınca kendi arama
  alanına odaklanan bir sayfa.

## Nasıl çalışır

Özellik başlarken sayfaya görünmeyen, kibar bir canlı bölge (`aria-live="polite"`, `aria-atomic`) ekler ve
yönlendiriciyi kendi parçasında yükler. Sonra yönlendiricinin geçerli yolunu izler:

- İlk yüklemede hiçbir şey olmaz: odak ve ekran okuyucu tarayıcının bıraktığı yerde kalır.
- Sonraki her yol değişiminde, değişimden sonraki bir mikro görevde düzenin `main` bölgesini bulur. Odak zaten
  `<main>`'in içinde değilse `<main>`'e odaklanır (`tabindex="-1"` taşıdığı için Tab durağı olmadan odak alabilir);
  bunu `preventScroll` ile yapar, sayfa zıplamaz. Ardından `document.title`'ı canlı bölgeye yazar; ekran okuyucu onu
  okur.

Başlık, yeni sayfanın yazdığı başlıktır (`Page`, `title`'ını düzenin `titleTemplate`'i üzerinden yazar). Canlı bölge ve
yönlendirici izleyicisi düzen gidince kaldırılır. Özelliğin seçeneği yoktur.

## Örnek

```tsx
import { Layout, Page } from "march/ui";
import { Outlet, Link } from "march/router";

// routeFocus is on by default: after clicking "Invoices", focus moves to <main>
// and screen readers hear "Invoices · Acme".
export const App = () =>
  <Layout titleTemplate="%s · Acme" nav={<nav><Link href="/invoices">Invoices</Link></nav>}>
    <Outlet />
  </Layout>;

export const Invoices = () => <Page title="Invoices">…</Page>;
```

## Sık yapılan hatalar

- Kapatıp yerine hiçbir şey yapmamak: klavye kullanıcıları Tab'a eski bağlantının yerinden başlar.
- Sayfalar arasında belge başlığını değiştirmemek: duyuru hep aynı başlığı okur. Her yolda `Page` kullan (ya da
  `document.title`'ı ayarla).
- Bölgesi olmayan bir Layout'ta kullanmak (`<main>` çizilmez): sayfada `<main>` yoktur, odak taşınmaz (başlık yine
  okunur); düzene bir bölge ya da `framed` ver.
