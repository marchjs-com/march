`glow(el, options?)` her satırın arkasında metnin kendi renginde yumuşak bir halenin büyüyüp sönmesini sürekli tekrarlar. Neon tarzı başlıklar ve dikkat çeken etiketler için uygundur.

## Ne zaman kullanılır

- Başlıkta nabız atan hale: **glow**.
- Titreyen neon tabela: **neon**.
- Metin üzerinde gezen ışık bandı: **shimmer**.
- Öğe düzeyinde döngü (tüm bir kartı döndürmek ya da nabız attırmak): `iterations: Infinity` ile **animate**.

## Nasıl çalışır

- Her satır `text-shadow`'u `0px 0px 0px currentColor`'dan `0px 0px 18px currentColor`'a götürür ve geri getirir (döngü gidip gelir; her yön 1400 ms, `"in-out"` ease). Parıltı rengi metin rengidir (`currentColor`); temanızı izler.
- **Satır** bazında çalışır (`by: "line"`). `text-shadow` ana iş parçacığında çizilir; uzun metinde kaçının.
- Bir döngüdür: `iterations` varsayılanı `Infinity`'dir, yani siz `stop()` çağırana dek (düz metni geri koyar) sürer. Sabit sayı için `iterations: 3` verin. Döngüler ekran dışında ve "hepsini duraklat" ile durur.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "line"`, `duration: 1400` ms, `stagger: 160` ms, `easing: "in-out"`.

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
import { glow } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("h2") as HTMLElement;
title.textContent = "Open 24/7";

// Play it; keep the result to control it later
const anim = glow(title, { duration: 1800 });
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa döngüler başlangıç duruşunda hareketsiz kalır.

## Sık yapılan hatalar

- Sonucu saklamadan her render'da döngü başlatmak: aynı öğede yeniden çağırmak önceki çalışmayı değiştirir, yine de dönen animasyonu saklayın ve öğe giderken `stop()` çağırın.
- Uzun paragraflarda döngü kullanmak: her parça kendi animasyonunu çalıştırır; `by: "word"` ya da kısa bir başlık kullanın.
- `finished`'in kendiliğinden çözülmesini beklemek: sonsuz döngü ancak durdurulunca çözülür.
- Açık zeminde koyu metinde kullanmak: metin renginde gölge neredeyse görünmez. Koyu zeminde açık metinle en iyi okunur.
