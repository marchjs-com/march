`counter(el, options?)` metindeki sayıyı `0`'dan değerine kadar sayar ve sayarken yerel biçime göre biçimlendirir: `₺12.500`, `₺0`'dan `₺12.500`'e koşan bir sayıya dönüşür. İstatistik, fiyat ve skor gibi hak edilmiş hissi vermesi gereken değerler için kullanılır.

## Ne zaman kullanılır

- Göründüğünde yukarı sayan istatistik ya da fiyat: **counter**.
- Mekanik çark gibi dönen rakamlar: **odometer**.
- Güncellediğiniz veriyi izleyen, öğesiz sayı: **animateValue**.

## Nasıl çalışır

- Öğenin metnindeki **ilk sayıyı** okur (`parseNumber`), öncesindeki ve sonrasındaki metni (`₺`, `%`, `kullanıcı`) korur ve her karede `önce + biçimli sayı + sonra` yazar. Sayı `start` (varsayılan `0`) değerinden `end` (varsayılan: metindeki sayı) değerine 1600 ms'de `"expo"` ease'iyle gider.
- Sayı ayrıştırma bir sezgiseldir: ardından tam üç rakam gelen `.` ya da `,` binlik ayraçtır (`1.250`, 1250 demektir); aksi halde son ayraç ondalık noktasıdır (`1,5` → 1.5, `12.500,75` → 12500.75). Gösterilen ondalık sayısı varsayılan olarak metindekiyle aynıdır; `decimals` ile değiştirin.
- Çıktı `Intl.NumberFormat` ile `locale`'e göre, yoksa öğenin üstündeki en yakın `lang` özniteliğine, o da yoksa tarayıcı diline göre biçimlenir. Aynı metin Türkçede `12.500`, İngilizcede `12,500` okunabilir.
- Erişilebilir kopya son metni tutar; ekran okuyucu `₺12.500`'ü bir kez duyar, ara değerleri duymaz. Bitince özgün metin geri konur.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "word"`, `duration: 1600` ms, `stagger: 0` ms, `easing: "expo"`.

- `el` — metni canlandırılacak öğe (`HTMLElement`). Animasyon sürerken alt düğümleri bölünmüş metinle değiştirilir; animasyon bitince ya da `stop()` çağrılınca özgün düğümler geri konur.
- `options` — isteğe bağlı `TextOptions`; hepsi isteğe bağlıdır:
  - `by` — hareket eden birim: `"char"` (grapheme kümeleri; `İ`, `ğ`, bayraklar ve aile emojileri bölünmez), `"word"` ya da `"line"`. Harfleri birbirine bağlanan yazılar (Arapça, Hint yazıları, Moğolca) her zaman kelimeye düşer.
  - `duration` — bir parçanın süresi (ms). `stagger` — bir parçanın başlamasıyla sonrakinin başlaması arasındaki süre (ms). `delay` — ilk parçadan önceki bekleme (ms).
  - `easing` — bir ease adı (`"out"`, `"expo"`, `"back"`, `"spring"`…), CSS ease dizesi ya da fonksiyon. `from` — kademenin nereden başladığı: `"start"`, `"end"`, `"center"`, `"edges"` ya da `"random"`.
  - `out` — `true` verilirse çıkış olarak oynar (geriye doğru, gizli biter). `iterations` — tekrar sayısı (`Infinity` sonsuz döngü). `keep` — bitince bölünmüş parçaları tut. `essential` — azaltılmış harekette de oynasın (metinde nadiren doğrudur).
  - `start`, `end`, `decimals`, `locale` — bu animasyonun `CounterOptions` alanları: nereden başlayacağı (varsayılan `0`), nerede biteceği (varsayılan: metindeki sayı), kaç ondalık gösterileceği (varsayılan: metindeki gibi) ve sayı biçimi yerel ayarı (varsayılan: en yakın `lang` özniteliği).

## Dönüş değeri

Bir `TextAnimation`: `playback` (motor oynatıcısı: `pause()`, `seek()`, `reverse()`, `playbackRate`…), `split` (`parts` dizisini taşıyan `SplitText`), `finished` (bitince ya da durdurulunca çözülen söz), `replay()` (aynı seçeneklerle baştan başlatır ve yeni animasyonu döndürür) ve `stop()` (iptal eder, özgün metni geri koyar). Zaten animasyon geçen bir öğede başka bir metin animasyonu çağırırsanız önceki önce durdurulur.

## Örnek

```ts
import { counter } from "march/motion/text";

const stat = document.querySelector("#revenue") as HTMLElement;
stat.textContent = "₺12.500";          // the number to reach
stat.lang = "tr";                      // formats as 12.500 (use "en" for 12,500)

// Count from 0 to 12.500; show no decimals
counter(stat, { decimals: 0, duration: 2000 });

// Count between two chosen values instead of 0 to the text's number
counter(document.querySelector("#score") as HTMLElement, { start: 40, end: 98, locale: "en" });
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa animasyon bitiş durumunu bir anda gösterir.

## Sık yapılan hatalar

- İçinde sayı olmayan metin: sayaç metnin ardına `0` (ya da verdiyseniz `end`) yazar. Metne sayı koyun ya da `end` verin.
- Bir buçuk için `1.250` yazmak: 1250 diye okunur. Türkçede `1,25` yazın ya da `end` ve `decimals`'i açıkça verin.
- Sabit genişlikli kutuda uzun sayılar: sayarken genişlik değişir. Rakamlar zıplamasın diye öğeye `font-variant-numeric: tabular-nums` verin.
