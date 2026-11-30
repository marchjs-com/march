`filterBlur(el, options)`, bir öğeyi **SVG Gauss bulanıklığı** ile bulanıklaştırır ve bulanıklığı canlandırarak
kaldırır (ya da ekler). `animate()`'in sürebildiği CSS `filter: blur()`'dan farkı, **tek eksende** bulanıklık
verebilmesidir; bu da hareket bulanıklığı (motion blur) görünümü sağlar: yandan çizgi çizerek gelip netleşen bir
başlık gibi. Bulanıklık yarıçapı bir motor değeridir; genel hız, "hepsini duraklat" ve azaltılmış hareket diğer tüm
hareketler gibi buna da uygulanır.

## Ne zaman kullanılır

- Girişte yönlü bir "vınlama" için: yatay iz için `axis: "x"`, dikey iz için `"y"`.
- Sıradan bir bulanıktan netleşme ya da netten bulanıklaşma için: ya varsayılan `axis: "both"` ile bunu kullanın ya da
  CSS filtresiyle çalışan ve compositor'da koşabilen yerleşik `blurIn` ön ayarını oynatın
  (`animate(el, "blurIn")`, `installPresets()` gerekir).
- Bulanıklık değil dalgalanma ve sıcak hava titremesi için: `displace()`. Birbirine karışan lekeler için: `goo()`.

## Nasıl çalışır

Her çağrı kendi filtresini (`<filter id="m-f-…">` içinde bir `feGaussianBlur`) öğenin hemen arkasına konan, görünmez
ve sıfır boyutlu bir `<svg>` içinde oluşturur, sonra öğenin satır içi `filter` değerini `url(#…)` yapar. Bir motor
değeri `from`'dan `to`'ya gider ve yarıçapı her karede `stdDeviation` içine yazar (0,01'e yuvarlanır, asla negatif
olmaz). `axis: "x"` ile sapma `"r 0"`, `"y"` ile `"0 r"` olur.

Playback tamamlandığında ve `to` değeri `0` ise (ve `keep` verilmemişse) filtre kaldırılır: görünmez `<svg>` silinir ve
öğenin önceki satır içi `filter` değeri geri konur. `to` 0 değilse ya da `keep: true` verdiyseniz filtre öğenin
üzerinde kalır ("diyalog açıkken bulanık" gibi kullanım için) ve görünmez `<svg>` öğe kaldırılana kadar DOM'da durur. İptal edilen playback, `to` ve `keep` ne olursa olsun filtreyi ve `<svg>`'yi her zaman kaldırır.

Filtre öğenin yanına eklendiği için öğenin bir ebeveyni olmalıdır.

## Parametreler

- `el` (`Element`): bulanıklaştırılacak öğe.
- `options`: tüm `animate()` zamanlama seçenekleri (`duration` varsayılan 800, `easing` varsayılan `"out"`, `delay`,
  `onComplete`, …) ve ek olarak:
  - `from` (sayı, varsayılan `12`): px cinsinden başlangıç yarıçapı.
  - `to` (sayı, varsayılan `0`): son yarıçap.
  - `axis` (`"x" | "y" | "both"`, varsayılan `"both"`): hangi yönün bulanıklaşacağı.
  - `keep` (boolean): `to` 0 olsa bile filtreyi tutar.

## Dönüş değeri

Bir `Playback`: duraklatabilir, sarabilir, ters çevirebilir ya da `await` edebilirsiniz.

## Örnek

```tsx
import { filterBlur } from "march/motion";

// A `use:` action: runs when the element is created, the returned function runs when it is removed
function streakIn(el: Element) {
  // Starts 24 px blurred along x only and settles sharp in 700 ms
  const play = filterBlur(el, { from: 24, axis: "x", duration: 700 });
  return () => play.cancel();
}

export function Headline() {
  return <h1 use:streakIn>Ship the thing</h1>;
}
```

## Sık yapılan hatalar

- 0'dan farklı bir değere canlandırıp temizlik beklemek: filtre (ve `<svg>`'si) kalır.
- Henüz DOM'da olmayan bir öğede başlatmak: filtreyi barındıracak ebeveyn yoktur. Bağlandıktan sonra çalıştırın.
- Aynı öğedeki kendi `filter` değerinizle birleştirmek: çağrı `style.filter`'ı yazar ve sonunda önceki satır içi değeri
  geri koyar; arada eklediğiniz filtre ezilir.
