`morphPage`, yönlendirici için bir sayfa geçişi varyantıdır: yeni sayfa, kullanıcının az önce bastığı bağlantı ya da kartın
içinden, tam sayfaya genişleyen yuvarlak köşeli bir kutu olarak büyür. Geri gidince sayfa aynı yere küçülür. **morph**'un
sayfa boyutundaki halidir: göz, tıkladığı şeyi yeni ekrana kadar izler.

Bir `PageVariant` değeridir, `{ name: "morph", frames }`. Kaydet, sonra bir rotanın `meta.transition`'ında `"morph"` adını yaz.

## Ne zaman kullanılır

- Ayrıntı sayfası açan kart ızgarası ya da bağlantı listesi: **morphPage**.
- Tıklamanın tam noktasından başlayan, yuvarlak bir açılış: **circle** varyantı.
- Aynı sayfada bir düğmenin diyaloğa dönüşmesi: **morph**.
- Tüm uygulama için tek bir geçiş: `pageTransitions({ type: ... })`.

## Nasıl çalışır

Varyantı (`usePageTransitions(morphPage)` ile) kaydetmek onu kullanılabilir yapar. Kareleri ilk istendiğinde ayrıca genel
bir yakalayıcı `pointerdown` dinleyicisi başlatır. Dinleyici son işaretçi basışını hatırlar: koordinatlarını ve altındaki
en yakın `a`, `button` ya da `[data-m-morph]` elemanının kutusunu. Tıklanan şey bağlantı ya da düğme değilse kartı
`data-m-morph` ile işaretle. İlk gezinmeye yol açan basış dinleyici oluşmadan önce olduğundan, o gezinme varsayılan kutudan
açılır.

Yeni sayfa için kareler, o hatırlanan kutuyla başlayan (canlanan sayfa alanına göre, köşeler 16 px yuvarlak) ve yuvarlaksız
tüm sayfaya açılan bir `clip-path: inset(...)`'tır; opaklık sürenin ilk %35'inde 0.6'dan 1'e çıkar. Büyürken yeni sayfa
eskinin üstünde durur. Basış yoksa ya da basılan eleman canlanan alanın dışındaysa (örneğin uygulama kabuğundaki bir bağlantı)
varsayılan yuvarlak bir kutudan açılır. Geri gidince kareler, ayrılan sayfada tersine oynatılır: kutuya kapanır. Yönlendiricinin
süresini ve yumuşatmasını, genel hızı ve azaltılmış hareketi (anında değişim) izler.

Yalnızca işaretçi basışları hatırlanır; klavyeyle gezinmede son basılan kutu kullanılır (hiç yoksa varsayılan), yani eski bir
yerden açılıyormuş gibi görünebilir.

## Prop'lar

Yok: bir bileşen değil, bir değerdir. Zamanlama `pageTransitions(options)`'tan ya da rotanın `meta.transition` nesnesinden
(`{ type: "morph", duration: 600 }`) gelir.

## Örnek

```tsx
import { pageTransitions, usePageTransitions, morphPage } from "march/motion";

usePageTransitions(morphPage);
pageTransitions({ type: "fade" });

// src/pages/photos/[id].tsx
export const meta = { transition: "morph" };

// the list page: each card is the thing the next page grows from
function Card(props: { id: number; title: string }) {
  return <a class="card" href={`/photos/${props.id}`}>{props.title}</a>;
}
```

## Sık yapılan hatalar

- Varyantı kaydetmeden kullanmak: `"morph"` bilinmez ve varsayılan geçiş oynar.
- Tüm kart listesini tek bir bağlantıya sarmak: büyüyen kutu kartın değil bağlantının kutusu olur.
- Klavyeyle açmada aynı kutuyu beklemek: yukarıya bak.
