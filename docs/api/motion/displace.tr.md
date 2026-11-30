`displace(el, options)` bir öğeyi SVG türbülans filtresiyle bozar, sonra bozulmanın yatışmasını sağlar: öğe dalgalanan suyun ya da
sıcak hava titreşiminin ardından görülüyormuş gibi başlar ve netleşir. "Glitch ile giriş", "su ile giriş" ya da "şok dalgası"
efektidir. Bozulmanın şiddeti bir motor değeridir; bu yüzden küresel hız, "hepsini durdur" ve azaltılmış hareket diğer
animasyonlar gibi buna da ulaşır.

## Ne zaman kullanılır

- Bir kahraman görseli, başlık ya da kart için dramatik giriş veya çıkış: **displace**.
- Netleşen yönlü bulanıklık (hareket bulanıklığı): aynı modüldeki `filterBlur`.
- Şekiller arasında sıvı, birleşen bir görünüm: `goo`.
- Sakin bir solma ya da kayma: **animate**. Yer değiştirme (displacement) büyük öğelerde boyama açısından ağırdır; idareli kullanın.

## Nasıl çalışır

Her çağrı kendi SVG filtresini kurar (bir `feTurbulence` gürültüsü ve bir `feDisplacementMap`); bunu öğenin hemen arkasına eklediği gizli
0x0 bir `<svg>` içine koyar ve öğenin satır içi `filter` değerini `url(#id)` yapar. Sonra yer değiştirme `scale` değerini
`from`'dan `to`'ya `animateValue` ile animasyonlar ve filtre özniteliğini her karede yeniden yazar.

- Animasyon tamamlandığında ve `to` 0 ise (varsayılan) filtre kaldırılır, SVG düğümü silinir ve öğenin önceki satır içi `filter`'ı
  geri konur. Başka bir değere animasyonlarsanız ya da `keep: true` verirseniz filtre kalır.
- Gürültü sabittir (`seed` değerinizle `fractalNoise`); bu yüzden görüntü tekrarlanabilir. `frequency` dalgaların inceliğini belirler
  (düşük geniş dalgalar, yüksek tanecik).
- Yalnızca CSSOM ve eklenen bir SVG düğümü kullandığı için (satır içi stil metni yok) katı bir İçerik Güvenliği Politikası ile uyumludur.

## Parametreler

`options` (`DisplaceOptions`, hepsi isteğe bağlı) animasyon seçeneklerini genişletir:

- `from` (varsayılan 50): başlangıç yer değiştirmesi (piksel).
- `to` (varsayılan 0): bitiş yer değiştirmesi.
- `frequency` (varsayılan 0.015): gürültünün temel frekansı.
- `octaves` (varsayılan 2): gürültü katman sayısı; fazlası daha çok ayrıntı ve daha çok maliyettir.
- `seed` (varsayılan 3): farklı tohum farklı desen verir.
- `keep` (varsayılan false): animasyondan sonra filtreyi tut.
- Herhangi bir `animate` seçeneği: `duration` (varsayılan 800), `easing` (varsayılan `"out"`), `delay`, `onComplete`...

## Dönüş değeri

Yer değiştirme animasyonunun `Playback`'i.

## Örnek

```tsx
import { displace } from "march/motion";

function Hero(props: { src: string }) {
  let img!: HTMLImageElement;

  // Ripple in when the image has loaded
  const onLoad = () => displace(img, { from: 80, to: 0, frequency: 0.02, duration: 1200 });

  return <img bind:this={img} src={props.src} on:load={onLoad} alt="" />;
}
```

## Sık yapılan hatalar

- Playback'i iptal edip temiz bir öğe beklemek: filtre yalnızca tamamlanınca temizlenir; bitmesine izin verin ya da filtreyi kendiniz
  kaldırın.
- Çok sayıda öğede aynı anda kullanmak: her çağrı bir filtre ve bir SVG düğümü ekler.
- Büyük bir öğede çok yüksek `from`: efekt dramatik değil bozuk görünür.
