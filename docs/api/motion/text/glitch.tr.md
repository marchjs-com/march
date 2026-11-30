`glitch(el, options?)` dijital bir bozulma oynatır: her karakter birkaç piksel sıçrar ve bir an macenta ve camgöbeği renk kanallarına ayrılır, sonra normale döner. Siberpunk, hata ve retro-teknoloji tasarımlarına uyar.

## Ne zaman kullanılır

- Kısa, sarsıntılı bozulma girişi: **glitch**.
- Devam eden titreme: **jitter** (döngü).
- Metne çözülen rastgele ikili titreme: **decode**.
- Harf harf değil, tek blok olarak hareket eden bir öğe ya da öğe listesi: `march/motion` içindeki **animate** / **animateList**.

## Nasıl çalışır

- Her karakter, aralarında `steps(1, end)` olan altı anahtar kare oynatır (kaymak yerine sıçrar): yatayda en çok 6px, dikeyde 3px rastgele `translate` ofsetleri ve bir yanda pembe (`rgb(255 0 128)`), diğer yanda camgöbeği (`rgb(0 220 255)`) kopya içeren, ofseti her adımda değişen bir `text-shadow`. Durgun bitirir.
- Karakterler rastgele sırayla (`from: "random"`) ve 15 ms arayla başlar. Ofsetler rastgeledir ve çağrıda üretilir; her çalıştırma farklıdır.
- `transform` ve `text-shadow` animasyonu yapar; gölgeler ana iş parçacığında çizilir, uzun metinde değil başlıklarda kullanın.
- Bir giriş animasyonudur: bir kez oynar, bitince bölme kaldırılır ve düz metin geri gelir; bitmiş sayfada fazladan işaretleme kalmaz. `{ out: true }` verirseniz çıkış olarak oynar: geriye çalışır, gizli biter ve siz `stop()` çağırana dek parçalar yerinde kalır.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "char"`, `duration: 650` ms, `stagger: 15` ms, `easing: "linear"`, `from: "random"`.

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
import { glitch } from "march/motion/text";

// The element whose text should animate
const title = document.querySelector("h1") as HTMLElement;
title.textContent = "SYSTEM ERROR";

// Play it; keep the result to control it later
const anim = glitch(title, { duration: 900 });
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa giriş doğrudan bitiş durumuna atlar (metin olduğu gibi görünür).

## Sık yapılan hatalar

- Bitince işaretlemenin bölünmüş kalmasını beklemek: girişler düz metni geri koyar. Parçalara sonradan ihtiyacınız varsa `keep: true` verin.
- Animasyon sürerken öğenin metnini değiştirmek: bölme, çağrı anındaki metnin görüntüsüdür. Metin değişince animasyonu yeniden başlatın.
- `out: true` ile çıkış oynatıp `stop()` çağırmayı unutmak: metin siz durdurana dek gizli kalır.
- Gövde metninde çalıştırmak: pembe ve camgöbeği gölgeler okunurluğu düşürür. Başlıkla sınırlayın ve bir kez oynatın.
