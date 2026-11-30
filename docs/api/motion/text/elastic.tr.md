`elastic(el, options?)` her karakteri yay gibi gerer: ince ve uzun başlar, normal şekline fırlar ve durmadan önce biraz sallanır. Metne lastik gibi, yaylı bir his verir.

## Ne zaman kullanılır

- Yaylı, lastik gibi giriş: **elastic**.
- Küçük aşımlı beliriş: **pop**.
- Geldikten sonra sallanma: **jelly**.
- Harf harf değil, tek blok olarak hareket eden bir öğe ya da öğe listesi: `march/motion` içindeki **animate** / **animateList**.

## Nasıl çalışır

- Her karakterin `transform`'u `scaleX(0.2) scaleY(1.6)`'dan `scaleX(1) scaleY(1)`'e, `opacity`'si 0'dan 1'e gider. `"elastic"` ease'i bitiş değerinin etrafında taşıp salınır; gördüğünüz sallanma budur.
- Karakterler 40 ms arayla başlar. `duration` varsayılan 600 ms'dir; elastic ease ile 1000 gibi uzun bir değer daha yavaş ve belirgin sallanma verir.
- Bir giriş animasyonudur: bir kez oynar, bitince bölme kaldırılır ve düz metin geri gelir; bitmiş sayfada fazladan işaretleme kalmaz. `{ out: true }` verirseniz çıkış olarak oynar: geriye çalışır, gizli biter ve siz `stop()` çağırana dek parçalar yerinde kalır.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "char"`, `duration: 600` ms, `stagger: 40` ms, `easing: "elastic"`.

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
import { elastic } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("h1") as HTMLElement;
title.textContent = "Spring into action";

// Play it; keep the result to control it later
const anim = elastic(title, { duration: 1000 });
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa giriş doğrudan bitiş durumuna atlar (metin olduğu gibi görünür).

## Sık yapılan hatalar

- Bitince işaretlemenin bölünmüş kalmasını beklemek: girişler düz metni geri koyar. Parçalara sonradan ihtiyacınız varsa `keep: true` verin.
- Animasyon sürerken öğenin metnini değiştirmek: bölme, çağrı anındaki metnin görüntüsüdür. Metin değişince animasyonu yeniden başlatın.
- `out: true` ile çıkış oynatıp `stop()` çağırmayı unutmak: metin siz durdurana dek gizli kalır.
- `easing`'i yumuşak bir değerle ezmek: sallanma ease'ten gelir; etki düz bir gerilmeye dönüşür.
