`maskReveal(el, options?)` her kelimeyi görünmez bir maskenin içinden yukarı sıyırarak açar: kelime satırının altında kırpılmış başlar ve kırpma açılırken yukarı kayar. Klasik editoryal "çizgiden yükselen metin" girişidir.

## Ne zaman kullanılır

- Başlıklar için temiz, editoryal açılış: **maskReveal**.
- Maskesiz yükselen karakterler: **rise**.
- Sırayla üstten ve alttan gelme: **splitReveal**.
- Harf harf değil, tek blok olarak hareket eden bir öğe ya da öğe listesi: `march/motion` içindeki **animate** / **animateList**.

## Nasıl çalışır

- Her kelime `clip-path`'i `inset(100% 0% 0% 0%)`'den (tamamen kırpık) `inset(0% 0% 0% 0%)`'e (kırpma yok), `transform`'u `translateY(40%)`'dan `0%`'e, 800 ms boyunca `"expo"` ease'iyle götürür. `opacity` değişmez; gizlemeyi maske yapar.
- Kelimeler 90 ms arayla başlar. `clip-path` ayrı katmanda işlenmez ama bütün kelimeleri canlandırmak başlıklar ve kısa paragraflar için yeterince ucuzdur.
- Kırpma her kelimenin kendi kutusunu izler; satır sarmalı çok satırlı metinde de, kelime kelime çalışır.
- Bir giriş animasyonudur: bir kez oynar, bitince bölme kaldırılır ve düz metin geri gelir; bitmiş sayfada fazladan işaretleme kalmaz. `{ out: true }` verirseniz çıkış olarak oynar: geriye çalışır, gizli biter ve siz `stop()` çağırana dek parçalar yerinde kalır.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "word"`, `duration: 800` ms, `stagger: 90` ms, `easing: "expo"`.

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
import { maskReveal } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("h1") as HTMLElement;
title.textContent = "Design without noise";

// Play it; keep the result to control it later
const anim = maskReveal(title, { stagger: 110 });
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa giriş doğrudan bitiş durumuna atlar (metin olduğu gibi görünür).

## Sık yapılan hatalar

- Bitince işaretlemenin bölünmüş kalmasını beklemek: girişler düz metni geri koyar. Parçalara sonradan ihtiyacınız varsa `keep: true` verin.
- Animasyon sürerken öğenin metnini değiştirmek: bölme, çağrı anındaki metnin görüntüsüdür. Metin değişince animasyonu yeniden başlatın.
- `out: true` ile çıkış oynatıp `stop()` çağırmayı unutmak: metin siz durdurana dek gizli kalır.
- Başlığa dar `line-height` vermek: kırpma kelimenin kutusunu kullanır; kutu glifden küçükse `g` ve `y` gibi harfler kesilebilir. Metne rahat bir `line-height` (1.2 ve üzeri) verin.
