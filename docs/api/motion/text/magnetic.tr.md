`magnetic(el, options?)` fare imleci yaklaşınca metnin karakterlerini imlece doğru eğer, imleç uzaklaşınca yumuşakça geri getirir; metin imlece çekiliyormuş gibi hissedilir. Kahraman başlıklar ve açılış sayfaları için eğlenceli bir hover efektidir.

## Ne zaman kullanılır

- İmlece doğru hareket ederek tepki veren metin: **magnetic**.
- İmleçten kaçan metin: **repel**.
- İmleci izleyen bir kart ya da düğme: metin bölmek yerine `magnet` / `hoverParallax` hareketleri.

## Nasıl çalışır

- Metin karakterlere bölünür. İmleç hareket ettikçe imlecin `radius` (varsayılan 120px) yakınındaki her karakter, imlece doğru en çok `strength` piksel (varsayılan 14) kayar; imleç ne kadar yakınsa çekim o kadar güçlüdür (güç `1 - mesafe / radius` ile ölçeklenir). Karakterler hedeflerine hareket motorunun saatiyle yumuşakça gider; genel hız ve "hepsini duraklat" uygulanır.
- Animasyon yalnızca var olduğu sürece pencerede `pointermove`, belgede `pointerleave` dinler (imlecin metnin üstünde olması gerekmez). İmleç gidince karakterler yumuşakça yerine döner ve kare başına iş kendiliğinden durur.
- Kendiliğinden bitmez: `stop()` çağırana dek tutulur (`keep: true`); `stop()` dinleyicileri kaldırır ve düz metni geri koyar.
- Azaltılmış harekette hiçbir şey kımıldamaz (`essential: true` verilmedikçe). Fare konumunu kullanır; üzerine gelme olmayan dokunmatik ekranlarda görünür bir şey yapmaz.
- Hareket motorunda çalışır; genel hız, "hepsini duraklat" ve yavaş çekim uygulanır.

## Parametreler

Bu animasyonun varsayılanları: `by: "char"`, `duration: 600` ms, `stagger: 30` ms, `easing: "out"`.

- `el` — metni canlandırılacak öğe (`HTMLElement`). Animasyon sürerken alt düğümleri bölünmüş metinle değiştirilir; animasyon bitince ya da `stop()` çağrılınca özgün düğümler geri konur.
- `options` — isteğe bağlı `TextOptions`; hepsi isteğe bağlıdır:
  - `by` — hareket eden birim: `"char"` (grapheme kümeleri; `İ`, `ğ`, bayraklar ve aile emojileri bölünmez), `"word"` ya da `"line"`. Harfleri birbirine bağlanan yazılar (Arapça, Hint yazıları, Moğolca) her zaman kelimeye düşer.
  - `duration` — bir parçanın süresi (ms). `stagger` — bir parçanın başlamasıyla sonrakinin başlaması arasındaki süre (ms). `delay` — ilk parçadan önceki bekleme (ms).
  - `easing` — bir ease adı (`"out"`, `"expo"`, `"back"`, `"spring"`…), CSS ease dizesi ya da fonksiyon. `from` — kademenin nereden başladığı: `"start"`, `"end"`, `"center"`, `"edges"` ya da `"random"`.
  - `out` — `true` verilirse çıkış olarak oynar (geriye doğru, gizli biter). `iterations` — tekrar sayısı (`Infinity` sonsuz döngü). `keep` — bitince bölünmüş parçaları tut. `essential` — azaltılmış harekette de oynasın (metinde nadiren doğrudur).
  - `radius` — imlecin etki alanı, px (varsayılan 120). `strength` — en büyük kayma, px (varsayılan 14).

## Dönüş değeri

Bir `TextAnimation`: `playback` (motor oynatıcısı: `pause()`, `seek()`, `reverse()`, `playbackRate`…), `split` (`parts` dizisini taşıyan `SplitText`), `finished` (bitince ya da durdurulunca çözülen söz), `replay()` (aynı seçeneklerle baştan başlatır ve yeni animasyonu döndürür) ve `stop()` (iptal eder, özgün metni geri koyar). Zaten animasyon geçen bir öğede başka bir metin animasyonu çağırırsanız önceki önce durdurulur.

## Örnek

```ts
import { magnetic } from "march/motion/text";

const heading = document.querySelector("h1") as HTMLElement;

// Letters lean toward the cursor within 160px, up to 18px
const effect = magnetic(heading, { radius: 160, strength: 18 });

// When the heading is removed or the page changes, release the listeners
// effect.stop();
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni yalnızca bir kez duyar: öğe görsel olarak gizli bir kopya tutar, hareket eden parçalar `aria-hidden` bir sarmalayıcıdadır; kimse "M e r h a b a" duymaz. Sistemde azaltılmış hareket açıksa karakterler hareket etmez.

## Sık yapılan hatalar

- Öğe giderken `stop()` çağırmayı unutmak: pencere dinleyicisi siz durdurana dek kalır (animasyon bilerek tutulur).
- Uzun paragraflarda kullanmak: imleç hareket ederken her karede her karakterin konumunu okur; başlıklarda kullanın.
- `finished`'in çözülmesini beklemek: sürekli bir efekttir, ancak durdurulunca çözülür.
