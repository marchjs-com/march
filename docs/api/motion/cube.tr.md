`cube`, iki sayfanın 3B bir küpün yüzleri olduğu sayfa geçişidir: eski sayfa kenarından menteşelenip uzaklaşırken yeni sayfa
yandan içeri savrulur; ikisi hareket eden kenarda buluşur. Çağıracağınız bir fonksiyon değil, router için hazır bir
`PageVariant`'tır.

## Ne zaman kullanılır

Yönü olan ardışık gezintilerde: karşılama akışındaki adımlar, mağaza sekmeleri, sayfa slayt gösterisi. Geri gidiş aynı
dönüşü ters yönde oynatır; sağdan-sola düzenlerde yön aynalanır. Düz açılışlar için `wipe`, `stack` ya da `curtain`;
tek bir kartın dönmesi için `flipPage` kullanın.

## Nasıl çalışır

- İki sayfa da `perspective(1400px)` içeren bir CSS dönüşümü ile 90 derece `rotateY` ve %100 `translateX` alır; böylece
  komşu yüzlerde dururlar. Soldan-sağa metinde ileri giderken: eski sayfanın dönüş merkezi sağ kenarıdır ve sola doğru
  uzaklaşır; yeni sayfa sağdan, merkezi sol kenarı olacak biçimde başlar ve düze doğru savrulur.
- Uzaklaşan yüzün parlaklığı 0.6'ya düşer; bu köşeye gölgeli bir kenar verir.
- Yön `forward` ya da `back`'tir (tarayıcı geçmişindeki sıraya göre belirlenir) ve RTL'de `-1` ile çarpılır.
- Her kare bir motor animasyonudur: küresel hız, "hepsini durdur" ve azaltılmış hareket uygulanır.

3B dönüşüm gerektirdiği için sayfalar dönerken taşabilmelidir: sayfa çıkışının (outlet) hemen çevresindeki bir sarmalayıcıda
`overflow: hidden` kullanmayın.

## Örnek

```ts
import { pageTransitions, usePageTransitions, cube } from "march/motion";

pageTransitions({ type: "fade" });
usePageTransitions(cube);

const routes = [
  { path: "/step/1", component: Step1, meta: { transition: "cube" } },
  { path: "/step/2", component: Step2, meta: { transition: "cube" } },
];
```

## Sık yapılan hatalar

- `usePageTransitions(cube)` ile kaydetmemek; ad bilinmeyen kalır.
- İki rota arasında farklı geçişler karıştırmak: ileri giderken varılan rota, geri giderken ayrılan rota belirler.
