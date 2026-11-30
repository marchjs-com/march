`pageTransitions(options?)`, March yönlendiricisi için animasyonlu sayfa geçişlerini açar. O olmadan gezinmek eski sayfayı
anında yenisiyle değiştirir. Açıkken eski sayfa solarak, kayarak ya da küçülerek çıkar, yenisi girer; "geri" animasyonu
tersten oynatır ve iki sayfada da bulunan bir eleman (küçük resim ile büyük resim) bir yerden diğerine süzülebilir. Her kare
motorun bir animasyonudur; bu yüzden genel hız, "hepsini durdur", yavaş çekim ve azaltılmış hareket diğer animasyonlar gibi
buna da işler. Başlangıçta, `createRouter()`'dan sonra bir kez çağır.

## Ne zaman kullanılır

- Tüm uygulamaya tek satırla akıcı gezinme vermek: **pageTransitions**.
- Daha gösterişli geçişler (tıklanan bağlantıdan daire açılması, küp, çevirme, silme): bu modüldeki varyantları
  `usePageTransitions(...)` ile kaydet ve rota başına seç; bkz. **PAGE_VARIANTS**.
- Tıklanan elemandan büyüyen bir sayfa: **morphPage** varyantı, tek sayfa içinde ise **morph**.
- Bir rota değil, tek bir bileşenin girişi ya da çıkışı için geçiş: eleman üzerinde `transition:` ya da **animate**.

## Nasıl çalışır

Yönlendirici her gezinmeyi `pageTransitions`'ın verdiği bir fonksiyonla sarar. Her gezinme için yönü belirler (ileri; geçmiş
daha eski bir kayda gittiyse geri; bkz. **navDirection**), geçişi bulur (aşağıda) ve iki yoldan birini çalıştırır:

- Tarayıcının View Transitions API'siyle (varsa ve `viewTransitions` `false` değilse): sayfa alanına bir
  `view-transition-name` verilir, tarayıcı eski ve yeni sayfanın anlık görüntüsünü alır, motor `::view-transition-old` /
  `-new` katmanlarını canlandırır. İki sayfada da aynı `data-m-shared="id"` taşıyan elemanlar aynı adı alır; tarayıcı onları
  konumlar arasında dönüştürür.
- Yoksa: eski sayfa çıkar (sürenin %40'ı), yönlendirici değiştirir, yeni sayfa girer (%60) ve paylaşılan elemanlar eski
  yerlerinden FLIP ile gelir.

Yalnızca değişen kısım canlanır: sayfa içinde bir `[data-m-transition]` elemanı varsa o, yoksa sayfanın kendisi; üstündeki
kabuk ve yerleşimler yerinde kalır. Adlandırılmış outlet'ler ve modal outlet aynı işlemi görür (modalın diyaloğu kendisi açılır
ve kapanır). Azaltılmış harekette ya da durdurulmuşken değişim anındadır. Bu sırada daha yeni bir gezinme başlarsa o kazanır,
eskisi bırakılır.

Bir rotanın hangi geçişi kullandığı: rotanın `meta.transition` değeri (tür adı, hiç istemiyorsan `false`,
`{ type, duration, easing, distance }` nesnesi ya da rota parametrelerinin fonksiyonu). İleri giderken yeni rota, geri
giderken ayrıldığın rota belirler; böylece geri aynı animasyonu tersine oynatır. Hiçbiri yoksa buraya verdiğin seçenekler
geçerlidir.

## Parametreler

İsteğe bağlı alanlardan oluşan bir seçenek nesnesi:

- `type` - `"fade"` (varsayılan), `"slide"` (yeni sayfa satır sonundan gelir; RTL'de yansır), `"scale"`, `"none"` ya da
  `usePageTransitions` ile kaydedilmiş bir ad.
- `duration` - ms. Varsayılan: genel varsayılan süre (değiştirilmediyse 240 ms).
- `easing` - varsayılan `"out"`.
- `distance` - kaymanın px cinsinden mesafesi. Varsayılan 32.
- `target` - yönlendirici outlet'i bulunamazsa yeni sayfa için CSS seçicisi (yalnızca yedek yolda).
- `viewTransitions` - `false` verirsen hep motor yolunu kullanır.

## Dönüş değeri

Sayfa geçişlerini yeniden kapatan bir fonksiyon.

## Örnek

```tsx
// main.tsx: once at startup, after the router exists
import { createRouter } from "march/router";
import { pageTransitions, usePageTransitions, circle, morphPage } from "march/motion";

createRouter({ routes });
usePageTransitions(circle, morphPage);   // register the variants that routes name
const stop = pageTransitions({ type: "fade", duration: 200 });
// ... later, if you ever need plain navigation again: stop();

// src/pages/photos/[id].tsx: a page module can name its own transition
import { params } from "march/router";
export const meta = { transition: "circle" };   // forward: a circle opens from the clicked link; back closes it
export default function Photo() {
  const { id } = params();
  // the same data-m-shared on the list page and here makes the picture glide between them
  return <img data-m-shared={`photo-${id}`} src={`/media/${id}.jpg`} alt="" />;
}

// a route can also give a full spec: export const meta = { transition: { type: "slide", duration: 300 } };
```

## Sık yapılan hatalar

- `createRouter()`'dan önce çağırmak: henüz sarılacak yönlendirici yoktur.
- `meta.transition`'da hiç kaydedilmemiş bir geçişin adını yazmak: yok sayılır ve varsayılan tür kullanılır. Önce varyantı
  `usePageTransitions` ile kaydet.
- Bir sayfadaki iki elemana aynı `data-m-shared`'ı vermek: yalnızca ilki kullanılır.
- Aynı sayfadaki sorgu ya da hash değişimini canlandırmasını beklemek: rota değişimleri içindir.
