`jitter(el, options?)` her karakteri bir iki piksel gergin gergin titretir; sonsuza dek. Hata durumları, soğuk ya da korku temaları ve gergin hissettirmesi gereken her şey için uygundur. `march/motion/text`'ten dışa açılan `jitter` bu döngüdür; rastgele sayı üreten yardımcı iç kullanımdadır.

## Ne zaman kullanılır

- Hiç durmayan gergin titreme: **jitter**.
- Başlayıp biten titreme (giriş): **glitch** ya da **shake**.
- Yumuşak dalgalanma: **wave**.
- Öğe düzeyinde döngü (tüm bir kartı döndürmek ya da nabız attırmak): `iterations: Infinity` ile **animate**.

## Nasıl çalışır

- Her karakter 400 ms içinde, aralarında `steps(1, end)` olan beş anahtar kare oynatır; kaymak yerine sıçrar: üçü her yöne en çok 1.5px'lik rastgele `translate(x, y)` ofseti, diğerleri `translate(0, 0)`'dır. Ofsetler çağrıda bir kez üretilir; desen her döngüde tekrarlanır ama her karakterin kendi deseni vardır.
- Tüm karakterler aynı anda titrer (`stagger: 0`). Yalnızca `transform` değişir, bu ucuzdur.
- Bir döngüdür: `iterations` varsayılanı `Infinity`'dir, yani siz `stop()` çağırana dek (düz metni geri koyar) sürer. Sabit sayı için `iterations: 3` verin. Döngüler ekran dışında ve "hepsini duraklat" ile durur.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "char"`, `duration: 400` ms, `stagger: 0` ms, `easing: "linear"`.

- `el` — metni canlandırılacak öğe (`HTMLElement`). Animasyon sürerken alt düğümleri bölünmüş metinle değiştirilir; animasyon bitince ya da `stop()` çağrılınca özgün düğümler geri konur.
- `options` — isteğe bağlı `TextOptions`; hepsi isteğe bağlıdır:
  - `by` — hareket eden birim: `"char"` (grapheme kümeleri; `İ`, `ğ`, bayraklar ve aile emojileri bölünmez), `"word"` ya da `"line"`. Harfleri birbirine bağlanan yazılar (Arapça, Hint yazıları, Moğolca) her zaman kelimeye düşer.
  - `duration` — bir parçanın süresi (ms). `stagger` — bir parçanın başlamasıyla sonrakinin başlaması arasındaki süre (ms). `delay` — ilk parçadan önceki bekleme (ms).
  - `easing` — bir ease adı (`"out"`, `"expo"`, `"back"`, `"spring"`…), CSS ease dizesi ya da fonksiyon. `from` — kademenin nereden başladığı: `"start"`, `"end"`, `"center"`, `"edges"` ya da `"random"`.
  - `out` — `true` verilirse çıkış olarak oynar (geriye doğru, gizli biter). `iterations` — tekrar sayısı (`Infinity` sonsuz döngü). `keep` — bitince bölünmüş parçaları tut. `essential` — azaltılmış harekette de oynasın (metinde nadiren doğrudur).

## Dönüş değeri

Bir `TextAnimation`: `playback` (motor oynatıcısı: `pause()`, `seek()`, `reverse()`, `playbackRate`…), `split` (`parts` dizisini taşıyan `SplitText`), `finished` (bitince ya da durdurulunca çözülen söz), `replay()` (aynı seçeneklerle baştan başlatır ve yeni animasyonu döndürür) ve `stop()` (iptal eder, özgün metni geri koyar). Zaten animasyon geçen bir öğede başka bir metin animasyonu çağırırsanız önceki önce durdurulur.

## Örnek

```ts
import { jitter } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("span") as HTMLElement;
title.textContent = "Connection lost";

// Play it; keep the result to control it later
const anim = jitter(title);
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa döngüler başlangıç duruşunda hareketsiz kalır.

## Sık yapılan hatalar

- Sonucu saklamadan her render'da döngü başlatmak: aynı öğede yeniden çağırmak önceki çalışmayı değiştirir, yine de dönen animasyonu saklayın ve öğe giderken `stop()` çağırın.
- Uzun paragraflarda döngü kullanmak: her parça kendi animasyonunu çalıştırır; `by: "word"` ya da kısa bir başlık kullanın.
- `finished`'in kendiliğinden çözülmesini beklemek: sonsuz döngü ancak durdurulunca çözülür.
- Uzun metinde sürekli çalışır bırakmak: süs amaçlı bir döngüdür ve okumayı yorabilir. Kısa etiketlerde kullanın, durum geçince `stop()` çağırın.
