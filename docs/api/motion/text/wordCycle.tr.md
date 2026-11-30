`wordCycle(el, options?)` bir kelime ya da kısa ifade listesini aynı yerde döndürür: mevcut kelime üstten çıkarken sıradaki
alttan kayarak girer ve bu sürekli tekrarlanır. Yazma olmadan "Yapıyoruz: [uygulama / site / araç]" efektidir.

## Ne zaman kullanılır

- Tek kelimesi değişen, yerleşimin zıplamaması gereken bir başlık: **wordCycle**.
- Aynı fikir ama yazma, silme ve imleçle: `typeLoop`.
- Kayma yerine bulanıklıkla birbirine karışan ifadeler: `morph`.
- Baştan sona okunması gereken bir liste (özellikler, adımlar): gerçek bir liste gösterin; döngü biri hariç hepsini
  gizler.

## Nasıl çalışır

Kelimeler `options.words`'ten gelir; yoksa öğenin kendi metni `|` karakterinden bölünür (kırpılır, boş parçalar atılır):
`<span>hızlı|küçük|erişilebilir</span>`. Her kelime **aynı grid hücresine** konur (`display: inline-grid`,
`overflow: hidden`); bu yüzden öğe en geniş kelime kadar genişler ve daha kısa bir kelime görününce çevresindeki metin
kaymaz. Yalnız etkin kelime görünür.

Her kelime döngüde `hold + duration` ms geçirir (`hold` varsayılanı **1600** ms, `duration` varsayılanı **500** ms:
değişim süresi). Son `duration` ms'de etkin kelime hücresinden
yukarı kayar (`translateY` yukarıda %100, opaklık 0) ve sırası geldiğinde kelime aynı biçimde alttan girer. Efekt bir
döngüdür (`iterations: Infinity` varsayılan); `stop()`'a kadar durumunu korur.

- `duration` değişim süresidir, yani bir kelimeden ötekine kaymanın süresi. `by`, `stagger` ve `from` yoktur, `easing`
  etkisizdir: kaymanın kendi yumuşak eğrisi vardır.
- Ekran okuyucu metni kelimelerin `", "` ile birleşimidir; görünen yığın `aria-hidden`'dır, okuyucular kelimelerin
  döndüğünü duymaz.
- "Hepsini duraklat" ve ekran dışında duraklar. Azaltılmış harekette ilk kelimede kalır.
- Tek kelime verirseniz yalnızca onu gösterir.

## Parametreler ve dönüş değeri

`options`: `CycleOptions` = `by`, `stagger` ve `from` olmayan `TextOptions`, artı `words?: string[]`, `hold?: number`
ve `duration` (değişim süresi, varsayılan 500). Bir `TextAnimation` döndürür; `stop()`
öğenin özgün içeriğini geri koyar.

## Örnek

```tsx
import { wordCycle } from "march/motion/text";
import { onCleanup } from "march";

function Hero() {
  let slot!: HTMLElement;
  let anim: ReturnType<typeof wordCycle> | undefined;

  queueMicrotask(() => { anim = wordCycle(slot, { words: ["apps", "sites", "tools"], hold: 1400 }); });
  onCleanup(() => anim?.stop());

  return <h1>Yapıyoruz: <span bind:this={slot} class="accent">apps</span></h1>;
}
```

## Sık yapılan hatalar

- Çok kısa kelimelerin yanına uzun bir ifade koymak: öğe en geniş ifadenin genişliğini alır.
- Metin bölmeye güvenirken kelimenin içine `|` yazmak; `words` seçeneğini kullanın.
- Kaldırılırken `stop()` çağırmayı unutmak: döngü çalışmaya devam eder.
