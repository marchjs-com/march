`bounce(el, options?)` metindeki karakterleri sırayla top gibi zıplatır: her harf ezilir, zıplar, iner ve yeniden ezilir; sonsuza dek. Logo, yükleniyor etiketi ya da maskot başlıklar için eğlenceli bir döngüdür.

## Ne zaman kullanılır

- Kısa bir metinde eğlenceli, enerjik döngü: **bounce**.
- Yumuşak dalgalanma: **wave**.
- Biten tek seferlik düşerek giriş: **bounceIn**.
- Öğe düzeyinde döngü (tüm bir kartı döndürmek ya da nabız attırmak): `iterations: Infinity` ile **animate**.

## Nasıl çalışır

- Her karakter, beş kareden oluşan 1200 ms'lik bir döngü çalıştırır: dinlenme, yukarı `0.6em` zıplama (hafif uzama, `scale(0.95, 1.05)`), ezilerek iniş (`scale(1.1, 0.9)`) ve yeniden dinlenme. Döngünün her bölümünün kendi ease'i vardır; bu yüzden animasyonun genel `easing` değeri `"linear"`'dır.
- Karakterler 70 ms arayla başlar; zıplama metin boyunca dalga gibi ilerler. Hareket `em` cinsinden olduğu için yazı boyutuyla ölçeklenir.
- Pürüzsüz bir yukarı aşağı hareket olan **wave**'den farkı: **bounce**'ta her döngüde bir dinlenme süresi ve inişte ezilme vardır.
- Bir döngüdür: `iterations` varsayılanı `Infinity`'dir, yani siz `stop()` çağırana dek (düz metni geri koyar) sürer. Sabit sayı için `iterations: 3` verin. Döngüler ekran dışında ve "hepsini duraklat" ile durur.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "char"`, `duration: 1200` ms, `stagger: 70` ms, `easing: "linear"`.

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
import { bounce } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("span") as HTMLElement;
title.textContent = "Loading";

// Play it; keep the result to control it later
const anim = bounce(title, { stagger: 90 });

// Stop the loop when the element is no longer needed (puts the plain text back)
// anim.stop();
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa döngüler başlangıç duruşunda hareketsiz kalır.

## Sık yapılan hatalar

- Sonucu saklamadan her render'da döngü başlatmak: aynı öğede yeniden çağırmak önceki çalışmayı değiştirir, yine de dönen animasyonu saklayın ve öğe giderken `stop()` çağırın.
- Uzun paragraflarda döngü kullanmak: her parça kendi animasyonunu çalıştırır; `by: "word"` ya da kısa bir başlık kullanın.
- `finished`'in kendiliğinden çözülmesini beklemek: sonsuz döngü ancak durdurulunca çözülür.
- `easing`'i yumuşak bir değerle değiştirmek: bölüm başına ease karelerin içindedir; genel `easing` değiştirmek tüm döngüyü eğer ve iniş hissi kaybolur.
