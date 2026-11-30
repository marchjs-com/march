`fade(el, options?)` karakterleri soldan sağa sırayla belirtir. Hareket yok, yalnızca saydamlık değişir; en sade metin girişidir.

## Ne zaman kullanılır

- Her tasarıma uyan sakin giriş: **fade**.
- Hareketli belirme: **rise** ya da **drop**.
- Rastgele, titreyen belirme: **dissolve**.
- Harf harf değil, tek blok olarak hareket eden bir öğe ya da öğe listesi: `march/motion` içindeki **animate** / **animateList**.

## Nasıl çalışır

- Her karakter 500 ms içinde `opacity`'yi 0'dan 1'e götürür ve öncekinden 30 ms sonra başlar. `by: "word"` ya da `"line"` ile parçaların varsayılan kademeleri daha uzundur (90 ve 160 ms).
- Çıkış olarak metni sessizce kaldırmanın yoludur: `fade(el, { out: true })` karakterleri soldurur ve çıkışlar parçaları tuttuğu için metin `stop()`'a dek görünmez kalır.
- Bir giriş animasyonudur: bir kez oynar, bitince bölme kaldırılır ve düz metin geri gelir; bitmiş sayfada fazladan işaretleme kalmaz. `{ out: true }` verirseniz çıkış olarak oynar: geriye çalışır, gizli biter ve siz `stop()` çağırana dek parçalar yerinde kalır.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "char"`, `duration: 500` ms, `stagger: 30` ms, `easing: "out"`.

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
import { fade } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("p") as HTMLElement;
title.textContent = "Hello, world";

// Play it; keep the result to control it later
const anim = fade(title, { by: "word" });

// Play it as an exit later; the text stays hidden until stop()
// fade(title, { out: true });
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa giriş doğrudan bitiş durumuna atlar (metin olduğu gibi görünür).

## Sık yapılan hatalar

- Bitince işaretlemenin bölünmüş kalmasını beklemek: girişler düz metni geri koyar. Parçalara sonradan ihtiyacınız varsa `keep: true` verin.
- Animasyon sürerken öğenin metnini değiştirmek: bölme, çağrı anındaki metnin görüntüsüdür. Metin değişince animasyonu yeniden başlatın.
- `out: true` ile çıkış oynatıp `stop()` çağırmayı unutmak: metin siz durdurana dek gizli kalır.
- Uzun metinde çok küçük `stagger` verip yine soldan sağa hissi beklemek: yaklaşık 10 ms'nin altında karakterler neredeyse birlikte belirir.
