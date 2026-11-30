`highlight(el, options?)` metnin arkasına satır satır fosforlu kalem işareti çizer; önemli kısım fosforlu kalemle boyanıyormuş gibi. İşaret çizildikten sonra kalır.

## Ne zaman kullanılır

- Akan metinde önemli bir ifadeyi işaretlemek: **highlight**.
- Metnin altına çizgi: **underline**; üstünden çizgi: **strike**.
- Kalmayan geçici renk vurgusu: **gradientSweep**.

## Nasıl çalışır

- Her satır parçasına `color` renginde (varsayılan: `var(--m-warning, #facc15)`'in saydamla %55 karışımı) düz bir degradeden oluşan `background-image` verilir; satır yüksekliğinin %45'i boyunda ve satırın alt kısmındadır. `background-size` `0% 45%`'ten `100% 45%`'e animasyonlanır. İşaret satırın başından okuma yönünde büyür (RTL metinde sağdan).
- Girişlerin aksine sonucunu korur: bitince işaret kalır ve satır parçaları siz `stop()` çağırana dek DOM'da durur; `stop()` işareti kaldırıp düz metni geri koyar. İşareti geri silmek için `out: true` verin.
- `color` herhangi bir CSS rengi alır (`"#fde68a"`, `"hsl(48 100% 70% / .6)"`, bir değişken). Metin okunur kalsın diye yarı saydam renk kullanın.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "line"`, `duration: 700` ms, `stagger: 160` ms, `easing: "in-out"`.

- `el` — metni canlandırılacak öğe (`HTMLElement`). Animasyon sürerken alt düğümleri bölünmüş metinle değiştirilir; animasyon bitince ya da `stop()` çağrılınca özgün düğümler geri konur.
- `options` — isteğe bağlı `TextOptions`; hepsi isteğe bağlıdır:
  - `by` — hareket eden birim: `"char"` (grapheme kümeleri; `İ`, `ğ`, bayraklar ve aile emojileri bölünmez), `"word"` ya da `"line"`. Harfleri birbirine bağlanan yazılar (Arapça, Hint yazıları, Moğolca) her zaman kelimeye düşer.
  - `duration` — bir parçanın süresi (ms). `stagger` — bir parçanın başlamasıyla sonrakinin başlaması arasındaki süre (ms). `delay` — ilk parçadan önceki bekleme (ms).
  - `easing` — bir ease adı (`"out"`, `"expo"`, `"back"`, `"spring"`…), CSS ease dizesi ya da fonksiyon. `from` — kademenin nereden başladığı: `"start"`, `"end"`, `"center"`, `"edges"` ya da `"random"`.
  - `out` — `true` verilirse çıkış olarak oynar (geriye doğru, gizli biter). `iterations` — tekrar sayısı (`Infinity` sonsuz döngü). `keep` — bitince bölünmüş parçaları tut. `essential` — azaltılmış harekette de oynasın (metinde nadiren doğrudur).
  - `color` — bant ya da işaret için herhangi bir CSS rengi (varsayılan yukarıda anlatıldı).

## Dönüş değeri

Bir `TextAnimation`: `playback` (motor oynatıcısı: `pause()`, `seek()`, `reverse()`, `playbackRate`…), `split` (`parts` dizisini taşıyan `SplitText`), `finished` (bitince ya da durdurulunca çözülen söz), `replay()` (aynı seçeneklerle baştan başlatır ve yeni animasyonu döndürür) ve `stop()` (iptal eder, özgün metni geri koyar). Zaten animasyon geçen bir öğede başka bir metin animasyonu çağırırsanız önceki önce durdurulur.

## Örnek

```ts
import { highlight } from "march/motion/text";

const phrase = document.querySelector("mark.key") as HTMLElement;

// Draw a soft yellow marker over the phrase
const mark = highlight(phrase, { color: "hsl(48 100% 60% / 0.55)", duration: 900 });

// Later: remove the marker and restore the plain text
// mark.stop();
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa efekt doğrudan bitiş durumuna atlar.

## Sık yapılan hatalar

- Opak renk kullanmak: metnin arkasında durmak yerine üstünü örter. Yarı saydam renk kullanın.
- Çizildikten sonra pencereyi yeniden boyutlandırmak: işaret çağrı anında ölçülen satırları izler; satır sonları değişince yeniden çizilmez.
