`gradientSweep(el, options?)` metin üzerinden bir kez renkli bir bant geçirir: harfler bir an uçtan uca akan bir degradeye dönüşür, sonra metin normal rengine döner. Yeni yüklenen ya da değişen bir başlığa dikkat çekici bir vurgudur.

## Ne zaman kullanılır

- Başlıkta tek seferlik renkli vurgu: **gradientSweep**.
- Sürekli ışık bandı: **shimmer**.
- Kalıcı fosforlu işaret: **highlight**.

## Nasıl çalışır

- Satır parçalarına metne kırpılmış (`background-clip: text`, `color: transparent`) bir `linear-gradient` arka plan verilir. Degrade önce metin renginiz, sonra pembeye (`#ec4899`) karışan bir `color` bandı (varsayılan `var(--m-primary, #6366f1)`), sonra yine metin renginizdir; `background-position`'ı sağdan sola kayar (RTL metinde ters). Yalnızca geçen bant renkli olur; gerisi, çağırdığınız anda okunan metin rengini korur.
- Satır başına 1400 ms'de `"in-out"` ease'iyle bir kez oynar ve giriş gibi bitince düz metni geri koyar (iz bırakmaz).
- `color` herhangi bir CSS rengi ya da değişkeni alır.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "line"`, `duration: 1400` ms, `stagger: 160` ms, `easing: "in-out"`.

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
import { gradientSweep } from "march/motion/text";

const title = document.querySelector("h1") as HTMLElement;

// Sweep a brand-colour band across the heading when the data arrives
gradientSweep(title, { color: "#0ea5e9", duration: 1800 });
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa efekt doğrudan bitiş durumuna atlar.

## Sık yapılan hatalar

- Oynarken rengi değişen öğede (örneğin `:hover` rengi) çağırmak: taban renk çağrı anında bir kez okunur; metin eski renkte yanıp sönebilir.
- Kalıcı degrade metin beklemek: düz metni geri koyar; sabit degrade için CSS `background-clip: text` kullanın.
