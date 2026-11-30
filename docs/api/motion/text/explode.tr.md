`explode(el, options?)` metni patlatır: her karakter rastgele bir yöne uçar, döner, ölçeklenir ve silinir; metnin ortasından başlar. Bir **çıkış**tır: katalog (`TEXT_ANIMATIONS`) onu girişlerden ayrı, `"exit"` ailesinde listeler.

## Ne zaman kullanılır

- Metni gürültüyle kaldırmak (silinen öğe, oyun sonu): **explode**.
- Dağınık parçalardan metin toplamak: **implode** ya da `explode(el, { out: true })`.
- Metni sessizce silmek: `fade(el, { out: true })`.
- Harf harf değil, tek blok olarak hareket eden bir öğe ya da öğe listesi: `march/motion` içindeki **animate** / **animateList**.

## Nasıl çalışır

- Her karakter yerinden rastgele bir ofsete (yatayda en çok 5em, dikeyde 4em) gider, en çok 360 derece döner, ölçeği 0.3 ile 1.8 arasında değişir ve `opacity` 1'den 0'a iner. Ofsetler çağrıda üretilir; her patlama farklıdır.
- Çıkış olduğu için bitince parçaları tutar; metin siz `stop()` çağırıp düz metni geri koyana dek **görünmez** kalır. Tersi için `{ out: true }` verin: karakterler geri uçup toplanır ve düz metin kendiliğinden döner.
- Merkezden başlar (`from: "center"`) ve karakterler arası 8 ms vardır; patlama hızla dışa yayılır.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "char"`, `duration: 900` ms, `stagger: 8` ms, `easing: "in"`, `from: "center"`.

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
import { explode } from "march/motion/text";

const label = document.querySelector("#message") as HTMLElement;

// Blow the text apart, then remove the element once it has finished
const anim = explode(label);
await anim.finished;
label.remove();

// To bring the text back instead of removing it: anim.stop() restores it
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa patlama doğrudan bitiş durumuna atlar.

## Sık yapılan hatalar

- Giriş gibi düşünmek: bitince metin `stop()`'a dek yoktur; sayfa boş görünür.
- `replay()` çağırıp aynı deseni beklemek: ofsetler her seferinde rastgeledir.
