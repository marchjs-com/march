`scrollTimeline`, bir animasyonun saati değil kaydırma çubuğunu izlemesini sağlar. Sıradan bir animasyonu (öğe ve
keyframe'ler) tarif edersiniz; yardımcı onu duraklatılmış tutar ve sayfanın ne kadar kaydırıldığına göre konumunu her
karede ayarlar. İzin yarısı kadar kaydırırsanız animasyon %50'dedir; geri kaydırırsanız tersine oynar. Kaydırmayla
anlatılan bir hikâye kurmanın yoludur: ekranı geçerken büyüyen kart, geçerken solan başlık.

## Ne zaman kullanılır

- Öğenin görünümü, ortaya çıkınca bir kez oynamak yerine kaydırma konumunun fonksiyonu olacaksa:
  **scrollTimeline**.
- Görününce bir kez oynamak: `reveal` ya da `inView`.
- Farklı hızlarda katmanlar: `parallaxLayers`; adımlı sabitlenmiş sahne: `stickyReveal`; ilerleme çubuğu:
  `scrollIndicator`.

## Nasıl çalışır

İki motor parçasından kurulur: duraklatılmış bir `Playback` (keyframe'ler, yavaşlama ve zaman çizelgeleri her yerdeki
gibi çalışır) ve kare başına bir kez `scrollFraction` ölçüp `seek(progress * duration)` çağıran `onScrollProgress`.
Varsayılanlar: süre 1000 ve `easing: "linear"` (süre yalnızca kaydırma ölçeğini belirler; kaydırma konumunun
yumuşatılmasını istemiyorsanız `linear` kalsın), `fill: "both"`; öğe geçişten önce ilk kareyi, sonra son kareyi tutar.
`track`, hedef bir Element ise varsayılan olarak öğenin kendisidir: altta görünüme girerken 0, üstten çıkarken 1.
Düz sayfa kaydırma konumu için `track: null`, geçişin yalnızca bir penceresini kullanmak için `range: [0.2, 0.8]`
verin. Genel "hepsini duraklat" seek'i durdurur; azaltılmış harekette motor temel olmayan animasyonları anında
bitirir, yani hedef son durumunu gösterir (bilgi taşıyan efektlerde seçeneklere `essential: true` verin).

## Parametreler

- `target` — `frames` verirseniz bir öğe (ya da motorun kabul ettiği hedefler); `frames` vermezseniz hazır bir
  `Playback` / `timeline`; duraklatılır ve kaydırmayla sürülür.
- `frames` — keyframe'ler (`[{ opacity: 0 }, { opacity: 1 }]`, dizi nesnesi ya da kayıtlı bir ad).
- `options` — motorun animate seçenekleri (`autoplay` hariç) ve `scrollFraction`'daki gibi `source`, `track`,
  `range`, `axis`.

## Dönüş değeri

Durdurma fonksiyonu: dinlemeyi bırakır ve animasyonu iptal eder.

## Örnek

```tsx
import { scrollTimeline } from "march/motion";

function Statement(props: { text: string }) {
  // as the card crosses the viewport it fades in, scales up, then stays
  const bind = (el: HTMLElement) => scrollTimeline(el, [
    { opacity: 0, transform: "translateY(60px) scale(.94)" },
    { opacity: 1, transform: "none" },
  ], { range: [0, 0.5] });
  return <p class="statement" use:bind>{props.text}</p>;
}
```

## Sık yapılan hatalar

- Normal bir `duration` beklemek: animasyon hiçbir zaman zamanla oynamaz; süre yalnızca kaydırma ölçeğini tanımlar.
- `linear` dışında bir yavaşlama kullanıp kaydırmanın neden eşitsiz hissettiğini merak etmek: yavaşlama ilerlemeyi
  yeniden şekillendirir.
- `use:` kullanmıyorsanız dönen durdurma fonksiyonunu çağırmayı unutmak: dinleyiciler kalır.
