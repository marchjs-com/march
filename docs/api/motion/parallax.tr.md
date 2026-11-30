`parallax`, kaydırırken bir elemanın sayfadan farklı bir hızda hareket etmesini sağlayan bir eylemdir (action); derinlik
hissi verir: metnin gerisinden gelen bir arka plan resmi ya da ters yönde süzülen yüzen bir şekil. Tek bir elemana
`use:parallax={speed}` ile bağlarsın; kaydırmayı dinler ve elemanı transform ile oynatır, böylece sayfada başka hiçbir şey
yeniden yerleşmez.

## Ne zaman kullanılır

- Tek sayı ile ayarlanan, tek elemanda hafif bir derinlik etkisi: **parallax**.
- Bir kapta her biri kendi derinliğinde birkaç katman: **parallaxLayers**.
- Kaydırma yerine fareyi ya da cihaz eğimini izleyen paralaks: `use:hoverParallax` (hareketlere bak).
- Girerken açılan bir eleman: `use:reveal` / `use:inView`.

## Nasıl çalışır

Her `scroll` olayında (pasif) eylem elemanın ekranın ortasına göre nerede olduğunu ölçer ve `transform: translate3d(0,
offset, 0)` yazar; ofset bu uzaklıkla orantılıdır: elemanın merkezi pencerenin merkezindeyken sıfır, uzaklaştıkça büyür.
Orantı `speed`'dir. Güncellemeler kare başına bire toplanır. Hemen bir kez çalışır; eleman kaydırmadan doğru yerde başlar.

- Pozitif hız elemanı kaydırma yönünün tersine oynatır; sayfadan yavaş gidiyormuş gibi görünür (arka plan). Negatif hız
  kaydırma yönünde oynatır; hızlı görünür (ön plan).
- Azaltılmış harekette transform kaldırılır ve eleman yerinde durur.
- Yalnızca dikey konum kullanılır. Pencerenin `scroll`'unu dinler; yeniden boyutlandırmayı ya da bir kutunun içindeki
  kaydırmayı dinlemez: bunlar için `source` kabul eden `parallaxLayers` kullan.

Eylem, dinleyiciyi kaldıran temizleme fonksiyonunu döndürür. Daha önce yazdığı transform elemanda kalır.

## Parametreler

Eylemin değeri: `use:parallax={0.3}`.

- `speed` - bir sayı, varsayılan `0.2`. Küçük tut, yaklaşık -0.5 ile 0.5: 0.3 hızı, ekranın merkezinden 100 px uzaktaki
  elemanı 30 px kaydırır. Sayı olmayan her değer `0.2`'ye döner.

## Dönüş değeri

Bir temizleme fonksiyonu (eleman kaldırılınca March çağırır).

## Örnek

```tsx
import { parallax } from "march/motion";

export const Hero = () => <section class="hero" style="overflow:hidden">
  {/* the picture trails the scroll a little: it seems further away */}
  <img src="/media/mountains.jpg" alt="" class="hero-bg" use:parallax={0.3} />
  <h1>Above the clouds</h1>
  {/* a floating badge moves faster than the page: it seems closer */}
  <span class="badge" use:parallax={-0.2}>New</span>
</section>;
```

İşaretleme dışında doğrudan da çağırabilirsin: `parallax(el, 0.3)` temizleme fonksiyonunu döndürür.

## Sık yapılan hatalar

- Kabı kırpmamak: oynayan resim kenarında boşluk açar. Kaba `overflow: hidden` ver ve resmi kaptan daha uzun yap.
- Büyük hız (iki yönde de 1'in üstü): eleman merkeze olan uzaklığından daha fazla yol alır. Ofset tam olarak hız çarpı o uzaklıktır; küçük tut.
- Aynı elemana kendi `transform`'unu koymak (ortalayan bir `translate`): eylem onun üzerine yazar. Elemanı sar ve paralaksı
  sarmalayıcıya ver.
- Kaydırılan bir iç kutuda çalışmasını beklemek: yalnızca pencere kaydırması izlenir.
