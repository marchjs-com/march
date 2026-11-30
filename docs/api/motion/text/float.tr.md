`float(el, options?)` metindeki kelimeleri hafifçe eğilerek çok yumuşak yukarı aşağı sürükler; suda yüzüyormuş gibi. Kahraman metinler için sakin, ortam hissi veren bir döngüdür.

## Ne zaman kullanılır

- Sakin, yüzen başlık: **float**.
- Daha hızlı, karakter düzeyinde dalgalanma: **wave**.
- Hareket yerine yumuşak parıltı: **glow**.
- Öğe düzeyinde döngü (tüm bir kartı döndürmek ya da nabız attırmak): `iterations: Infinity` ile **animate**.

## Nasıl çalışır

- **Kelime** bazında çalışır: her kelime `translateY`'de `0em`'den `-0.18em`'e gider ve `0` ile 2 derece arasında döner (yön, kelimenin sırasına göre değişir: tek sıralılar bir yana, çift sıralılar diğer yana eğilir). Döngü 2400 ms boyunca `"in-out"` ease'iyle gidip gelir.
- Kelimeler 300 ms arayla başlar; birlikte hareket etmezler ve metin organik görünür.
- Bir döngüdür: `iterations` varsayılanı `Infinity`'dir, yani siz `stop()` çağırana dek (düz metni geri koyar) sürer. Sabit sayı için `iterations: 3` verin. Döngüler ekran dışında ve "hepsini duraklat" ile durur.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "word"`, `duration: 2400` ms, `stagger: 300` ms, `easing: "in-out"`.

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
import { float } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("h1") as HTMLElement;
title.textContent = "Drifting through the quiet";

// Play it; keep the result to control it later
const anim = float(title);
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa döngüler başlangıç duruşunda hareketsiz kalır.

## Sık yapılan hatalar

- Sonucu saklamadan her render'da döngü başlatmak: aynı öğede yeniden çağırmak önceki çalışmayı değiştirir, yine de dönen animasyonu saklayın ve öğe giderken `stop()` çağırın.
- Uzun paragraflarda döngü kullanmak: her parça kendi animasyonunu çalıştırır; `by: "word"` ya da kısa bir başlık kullanın.
- `finished`'in kendiliğinden çözülmesini beklemek: sonsuz döngü ancak durdurulunca çözülür.
- `by: "char"` vermek: her harf ayrı sürüklenir ve metin dağılıyor gibi görünür; kelime ya da satır kullanın.
