`bounceIn(el, options?)` her karakteri yukarıdan düşürür ve yerine oturmadan önce taban çizgisinde zıplatır. Kısa başlıklar, oyun adları ve eğlenceli marka metinleri için enerjik bir giriştir.

## Ne zaman kullanılır

- Sekmeli, enerjik giriş: **bounceIn**.
- Sekmesiz düz düşüş: **drop**.
- Aynı zıplamanın sonsuz döngüsü: **bounce**.
- Harf harf değil, tek blok olarak hareket eden bir öğe ya da öğe listesi: `march/motion` içindeki **animate** / **animateList**.

## Nasıl çalışır

- Her karakter `translateY(-1.6em)`'den `0`'a iner ve aynı anda `opacity: 0`'dan `1`'e geçer; sekmeleri `"bounce"` ease'i yapar. Mesafe `em` cinsindendir, yazı boyutunu izler.
- Karakterler 50 ms arayla başlar (varsayılan 30 ms'den yavaş); böylece tek tek sekmeler görünür.
- Bir giriş animasyonudur: bir kez oynar, bitince bölme kaldırılır ve düz metin geri gelir; bitmiş sayfada fazladan işaretleme kalmaz. `{ out: true }` verirseniz çıkış olarak oynar: geriye çalışır, gizli biter ve siz `stop()` çağırana dek parçalar yerinde kalır.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "char"`, `duration: 900` ms, `stagger: 50` ms, `easing: "bounce"`.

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
import { bounceIn } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("h2") as HTMLElement;
title.textContent = "Game over";

// Play it; keep the result to control it later
const anim = bounceIn(title);
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa giriş doğrudan bitiş durumuna atlar (metin olduğu gibi görünür).

## Sık yapılan hatalar

- Bitince işaretlemenin bölünmüş kalmasını beklemek: girişler düz metni geri koyar. Parçalara sonradan ihtiyacınız varsa `keep: true` verin.
- Animasyon sürerken öğenin metnini değiştirmek: bölme, çağrı anındaki metnin görüntüsüdür. Metin değişince animasyonu yeniden başlatın.
- `out: true` ile çıkış oynatıp `stop()` çağırmayı unutmak: metin siz durdurana dek gizli kalır.
- Uzun paragrafta kullanmak: karakter başına 50 ms ile son harfler saniyeler sonra başlar. `stagger`'ı düşürün ya da `by: "word"` kullanın.
