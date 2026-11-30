`circle`, yeni sayfanın kullanıcının en son bastığı noktadan (bağlantı, kart, düğme) büyüyen bir daire olarak açıldığı sayfa
geçişidir. Geri gidişte tersine çalışır: eski sayfa küçülen bir dairenin içine kapanır. Çağıracağınız bir fonksiyon değil,
router için hazır bir `PageVariant`'tır.

## Ne zaman kullanılır

Dokunulan şeye bağlı hissettirmesi gereken alt sayfa geçişlerinde: fotoğraf ızgarasından fotoğraf açmak, kartın detay
sayfasını açması. Basılan öğenin sayfaya dönüşür gibi görünmesini istiyorsanız `morphPage` daha yakındır (yuvarlak bir kutu
bağlantıdan büyür); tarafsız bir açılış için `curtain` ya da `wipe` kullanın.

## Nasıl çalışır

- İlk kullanımda varyant `window` üzerine tek bir yakalama aşaması (capture) `pointerdown` dinleyicisi kurar ve sayfanın
  herhangi bir yerindeki son basışın konumunu hatırlar.
- Gezinme sayfaları değiştirirken bu konum, sayfanın animasyonlanan bölümünün (varsa `data-m-transition` işaretli öğe, yoksa
  sayfa) yüzdesine çevrilir ve dairenin merkezi olur. Yarıçap en uzak köşeye ulaşır; bu yüzden sonunda sayfa tamamen açılır.
- İleri: yeni sayfa eskisinin üstüne (`z-index`) konur ve `clip-path`'i 0 yarıçaptan tam boyuta büyür. Geri: eski sayfa, yeni
  sayfanın üstünde sıfıra kadar kırpılır.
- Klavyeyle gezinmede ya da basış olmadan açılmış sayfada daire son basışın olduğu yerden açılır; hiç basış yoksa merkezden
  (50% 50%). Dinleyici ilk geçişin kendisi tarafından kurulduğu için, başlangıçtan sonraki ilk gezinme merkezden açılır.
- Her kare bir motor animasyonudur: küresel hız, "hepsini durdur" ve azaltılmış hareket uygulanır.

## Örnek

```ts
import { pageTransitions, usePageTransitions, circle } from "march/motion";

pageTransitions({ type: "fade", duration: 500 });
usePageTransitions(circle);

const routes = [
  { path: "/", component: Grid },
  // Opens as a circle from the card that was pressed
  { path: "/photo/:id", component: Photo, meta: { transition: "circle" } },
];
```

## Sık yapılan hatalar

- Önce `usePageTransitions(circle)` ile varyantı kaydetmemek.
- Bir bağlantıda klavyeyle "Enter"a basıldığında dairenin odaklı öğeyi izleyeceğini sanmak: son fare/dokunma basışını kullanır.
- Sayfa etrafına `overflow: hidden` yuvarlak sarmalayıcılar koyup köşelerin kırpılmasına şaşırmak: daire sayfa kutusunun
  kendisini kırpar.
