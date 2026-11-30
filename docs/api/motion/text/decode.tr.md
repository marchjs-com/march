`decode(el, options?)` metni titreyen ikili rakamlar olarak gösterir ve rastgele sırayla gerçek karakterlere çözer; şifre çözülen bir mesaj gibi. Başlıklar, durum satırları ve terminaller için teknik, "hacker" tarzı bir giriştir.

## Ne zaman kullanılır

- "Şifre çözülüyor" girişi: **decode**.
- Alfabede dönüp tek tek oturan harfler: **scramble**.
- Yağan yeşil glifler: **matrix**.

## Nasıl çalışır

- Her karakter başta gizlidir. Rastgele bir sırayla her biri `chars` (varsayılan `"01"`) içinden yaklaşık 50 ms'de bir değişen rastgele glifler göstermeye başlar ve biraz sonra gerçek karakterine oturur. Her karakter, oturmadan yaklaşık zaman çizelgesinin %35'i kadar önce titremeye başlar.
- Her karakterin genişliği bir kez ölçülüp sabitlenir; glifler değişirken satır genişliği oynamaz (çağırırken metnin yerleşmiş olması gerekir, `display: none` olmamalı).
- `duration` (varsayılan 1600 ms) tüm metin içindir, karakter başına değil; `from` çözülme sırasını belirler (varsayılan `"random"`).
- Erişilebilir kopya ilk kareden itibaren gerçek metni taşır.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "char"`, `duration: 1600` ms, `stagger: 0` ms, `easing: "linear"`, `from: "random"`.

- `el` — metni canlandırılacak öğe (`HTMLElement`). Animasyon sürerken alt düğümleri bölünmüş metinle değiştirilir; animasyon bitince ya da `stop()` çağrılınca özgün düğümler geri konur.
- `options` — isteğe bağlı `TextOptions`; hepsi isteğe bağlıdır:
  - `by` — hareket eden birim: `"char"` (grapheme kümeleri; `İ`, `ğ`, bayraklar ve aile emojileri bölünmez), `"word"` ya da `"line"`. Harfleri birbirine bağlanan yazılar (Arapça, Hint yazıları, Moğolca) her zaman kelimeye düşer.
  - `duration` — bir parçanın süresi (ms). `stagger` — bir parçanın başlamasıyla sonrakinin başlaması arasındaki süre (ms). `delay` — ilk parçadan önceki bekleme (ms).
  - `easing` — bir ease adı (`"out"`, `"expo"`, `"back"`, `"spring"`…), CSS ease dizesi ya da fonksiyon. `from` — kademenin nereden başladığı: `"start"`, `"end"`, `"center"`, `"edges"` ya da `"random"`.
  - `out` — `true` verilirse çıkış olarak oynar (geriye doğru, gizli biter). `iterations` — tekrar sayısı (`Infinity` sonsuz döngü). `keep` — bitince bölünmüş parçaları tut. `essential` — azaltılmış harekette de oynasın (metinde nadiren doğrudur).
  - `chars` — bir karakter çözülmemişken gösterilen glifler (varsayılan `"01"`).

## Dönüş değeri

Bir `TextAnimation`: `playback` (motor oynatıcısı: `pause()`, `seek()`, `reverse()`, `playbackRate`…), `split` (`parts` dizisini taşıyan `SplitText`), `finished` (bitince ya da durdurulunca çözülen söz), `replay()` (aynı seçeneklerle baştan başlatır ve yeni animasyonu döndürür) ve `stop()` (iptal eder, özgün metni geri koyar). Zaten animasyon geçen bir öğede başka bir metin animasyonu çağırırsanız önceki önce durdurulur.

## Örnek

```ts
import { decode } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("h1") as HTMLElement;
title.textContent = "ACCESS GRANTED";

// Play it; keep the result to control it later
const anim = decode(title, { chars: "01", duration: 2000 });
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa animasyon bitiş durumunu bir anda gösterir.

## Sık yapılan hatalar

- Gizli (`display: none`) bir öğede çağırmak: genişlik ölçümü 0 döner ve karakterler sabitlenmez.
- Orantılı yazı tipinden terminal görünümü beklemek: karakterler ölçülen genişlikte ortalanır, ama bu efekt için tek aralıklı yazı tipi doğru görünür.
