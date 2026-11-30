`typewriter(el, options?)` öğenin metnini bir terminal ya da kendi kendine yazılan bir giriş satırı gibi, harf harf yazar;
son yazılan harfin ardında bir imleç çizer. `out: true` verirseniz yazmak yerine metni siler.

## Ne zaman kullanılır

- Bir kez yazılacak satır (selamlama, demodaki bir komut): **typewriter**.
- Sürekli yazılıp silinen birkaç ifade ("Uygulama / site / araç yapıyoruz"): `typeLoop`.
- Yazılmadan kayarak giren çıkan ifadeler: `wordCycle`.
- Yazılmak yerine titreyerek yerine oturan harfler: `scramble`, `decode`, `matrix`.

## Nasıl çalışır

Bir "içerik efekti"dir: metin karakterlere (grapheme; yani `İ`, `ğ` ve emoji bütün kalır) bölünür ve hareket motorunun
saatinde 0'dan 1'e giden tek bir ilerleme değeri çalışır. Her karede ilk `round(p * n)` karakter görünür, kalanlar
`visibility: hidden` olur. Gizli karakterler yerlerini korur; yazarken satır yeniden akmaz.

- `duration` varsayılanı **karakter başına 55 ms**'dir (20 karakterlik satır 1,1 sn sürer); `easing` varsayılanı
  `"linear"`. Toplam süreyi siz vermek isterseniz `duration` kullanın.
- `caret` (varsayılan `true`) son görünen karakterin hemen ardına ince bir çubuk (`span.m-tx-caret`, `currentColor`)
  koyar. `caret: false` imleçsiz yazar. İmleç yazı bitince kaldırılır; kendiliğinden yanıp sönmez.
- `out: true` geriye doğru çalışır: metin tam başlar ve silinir. Parçalar `stop()`'a kadar gizli kalır.
- Ekran okuyucular ilk kareden itibaren gizli bir kopyadan gerçek ve tam metni alır; yazılan parçalar `aria-hidden`'dır.
- Giriş animasyonları bitince düz metni geri koyar (`keep` varsayılanı `false`).
- Azaltılmış harekette metin bir anda tam görünür. `delay`, `iterations`, `essential` ve diğer `TextOptions` geçerlidir;
  `by` varsayılan olarak karakterdir (`by: "word"` kelime kelime yazar).

## Parametreler ve dönüş değeri

`el` metni yazılacak öğedir. `options` bir `TypeOptions`'tır: tüm `TextOptions` ve `caret`. Bir `TextAnimation` döndürür
(`playback`, `split`, `finished`, `replay()`, `stop()`).

## Örnek

```tsx
import { typewriter } from "march/motion/text";
import { onCleanup } from "march";

function Terminal() {
  let line!: HTMLElement;
  let anim: ReturnType<typeof typewriter> | undefined;

  queueMicrotask(() => { anim = typewriter(line, { delay: 300 }); });
  onCleanup(() => anim?.stop());

  // Erase the line, then type it again
  const redo = async () => {
    await typewriter(line, { out: true, duration: 600 }).finished;
    anim = typewriter(line);
  };

  return (
    <div>
      <code bind:this={line}>npm create march@latest</code>
      <button on:click={redo}>Tekrarla</button>
    </div>
  );
}
```

## Sık yapılan hatalar

- Tıklanabilir işaretleme içeren metni yazdırmak: bölme iç içe öğeleri korur ama imleç karakterlerin arasına girer; çok
  uzun bağlantılar yazılırken tuhaf görünür.
- İmlecin sonda kalmasını beklemek: tamamlanınca kaldırılır.
- Aynı öğede iki metin animasyonunu birlikte beklemek: ikincisi birincisini durdurur.
