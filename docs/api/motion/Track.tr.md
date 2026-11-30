`Track`, motorun içsel "zaman içinde tek bir özellik" nesnesidir. `animate()` ya da `timeline()` için keyframe yazdığında
motor animasyonu yapılan her özelliği (`opacity`, `transform`, bir renk, bir canvas alanı, bir WebGL uniform'u) okur ve
değerlerini tek bir `Track` içine derler: nesne ya da metin üretmeden herhangi bir ilerlemede örneklenebilen, önceden
ayrılmış küçük sayı dizileri. Normalde kendin oluşturmazsın; kendi animasyon sürücünü (yeni bir hedef türü) yazanlar ya da
motorun tam olarak ne hesapladığını okumak isteyenler için dışa açılmıştır.

## Ne zaman kullanılır

- Uygulama kodunda herhangi bir şeyi canlandırmak: `Track` değil, `animate()`, `timeline()`, `animateValue()` ya da
  `track()` (küçük harfli) kullan.
- Yeni bir sürücü (motorun henüz canlandıramadığı bir hedef, örneğin özel bir çizici): `defineDriver` motordan `Track`'leri
  alır; değerleri yazmak için `track.out`, `track.num()`, `track.text()` ya da `track.rgba()` okursun.
- Keyframe aradeğerlemesini denetlemesi gereken testler ve araçlar: `normalize(frames)` ile `Track` kur ve örnekle.

## Nasıl çalışır

`normalize(frames)` keyframe'leri (kare dizisi ya da özellik bazlı `{ opacity: [0, 1] }`) özellik başına bir ham izlek
(raw track) haline getirir; ofsetler CSS'teki gibi doldurulur (ilki 0, sonuncusu 1, aradakiler eşit dağılır). Ardından
`new Track(raw, current)` onu derler. `current`, bir keyframe'in o özelliği atladığı yerde kullanılacak değeri (öğenin
şimdiki değeri) verir.

Yapıcı ilk değere bakıp bir tür seçer (`kind` alanı):

- `0` sayılar: düz bir sayı (`scalar`), `[x, y, z]` gibi bir vektör (`vector`) ya da içinde sayı geçen metin, örneğin
  `"translate(0px, 10%) rotate(0deg)"`. Metinlerde sayıların çevresindeki yazı her keyframe'de aynı olmalıdır; yalnızca
  sayılar aradeğerlenir.
- `1` renkler: herhangi bir CSS rengi. Aradeğerleme OKLab renk uzayında (önceden çarpılmış) yapılır; bu, bulanık ara tonları
  önler; `n` 4'tür (L, a, b, alfa).
- `2` ayrık: geri kalan her şey (`"auto"`, `"block"`, farklı biçimli metinler). Değer iki keyframe'in ortasında değişir.

`sample(p)` ilerleme `p` değerini (0..1; yaylar gibi yavaşlama eğrileri aşabilir, uç dilimler dışarı uzatılır) alır,
dilimi bulur, o keyframe'in yavaşlama eğrisini uygular ve sonucu `out` içine (uzunluğu `n` olan bir `Float64Array`) yazar.
JavaScript hedefleri için kare başına hiçbir şey ayrılmaz. Sonra bir sürücü değeri ihtiyaç duyduğu biçimde okur:

- `num()` - ilk sayı (düz sayısal özellik).
- `text()` - CSS metni: sayılar metinlerinin içine geri konur, renkler `oklab(...)` olur, ayrık değerler seçildiği gibi gelir.
- `rgba(dest, offset)` - WebGL uniform'ları için sRGB 0..1 ve alfa olarak renk.
- `out` - ham sayılar (vektörler).

## Alanlar

`prop` (özellik adı), `kind` (0, 1 ya da 2), `n` (değer başına sayı), `out` (şu an örneklenen sayılar), `scalar` ve
`vector` (özgün değerin türü).

## Örnek

```ts
import { normalize, Track } from "march/motion";

// Compile the keyframes of a 3-step opacity animation and read it at 25% and 75%.
const [raw] = normalize({ opacity: [0, 1, 0.5] });
const t = new Track(raw!, () => 1);

t.sample(0.25);
console.log(t.num()); // 0.5, halfway between the first two values

t.sample(0.75);
console.log(t.text()); // "0.75", halfway between 1 and 0.5
```

## Sık yapılan hatalar

- Bir şeyi canlandırmak için uygulama kodunda `Track` kurmak: motor bunu `animate()` içinde senin yerine yapar.
- Bir `Track`'i saklayıp `out` değerinin yerinde kalmasını beklemek: her `sample()` onun üzerine yazar.
- Metinleri farklı biçimli keyframe'ler (`"10px"` ile `"2em"` ya da `translate(0px)` ile `translateX(10px)`) ayrık olur ve
  süzülmek yerine ortada değişir. Sayıların çevresindeki metni aynı tut.
