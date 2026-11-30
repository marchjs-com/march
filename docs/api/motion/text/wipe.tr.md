`wipe(el, options?)` metnin her satırını, okuma yönü boyunca kayan temiz bir maskeyle açar; bir perdenin çekilmesine
benzer. Başlıklar için keskin, editoryal bir giriştir.

## Ne zaman kullanılır

- Satır satır açılması gereken bir başlık ya da alt başlık: **wipe**.
- Görünmez bir maskeden yükselen kelimeler: `maskReveal`. Kayarak giren karakterler: `slideIn`.
- Metnin boyunca tamamen net kalması gerekiyorsa: `wipe` metni bulanıklaştırmaz ya da oynatmaz, yalnızca kırpar.

## Nasıl çalışır

Metin **satırlara** bölünür; satırlar kelimelerin nerede kaydığı ölçülerek bulunur. Her satırda `clip-path`
`inset(0% 100% 0% 0%)`'den (hiçbir şey görünmez) `inset(0% 0% 0% 0%)`'e (hepsi görünür) gider; sağdan sola metinde
kırpma karşı kenardan başlar (`inset(0% 0% 0% 100%)`), böylece açılış hep okuma yönünü izler.

- Varsayılanlar: `duration` 900 ms, `easing` `"in-out"`, satırlar arası `stagger` 160 ms.
- `clip-path` kompozitörde değildir ama birkaç satırlık metinde ucuzdur.
- Diğer seçenekler: `delay`, `from` (`"end"` son satırı önce açar), `iterations`, `essential`, `keep`.
- Giriş sonunda düz metni geri koyar. `out: true` çıkış olarak oynatır: kırpma sondan başa kapanır ve satırlar `stop()`'a
  kadar gizli kalır.
- Gerçek metin gizli bir kopyada ekran okuyucular için korunur; kırpılan parçalar `aria-hidden`'dır.
- Azaltılmış harekette metin bir anda tam görünür.

## Dönüş değeri

Bir `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`).

## Örnek

```tsx
import { wipe } from "march/motion/text";

function Banner() {
  let title!: HTMLElement;

  const hideThenShow = async () => {
    // Close the text first, then reveal it again
    await wipe(title, { out: true, duration: 500 }).finished;
    wipe(title, { stagger: 120 });
  };

  return (
    <header>
      <h1 bind:this={title}>Yayına çıkmak için gereken her şey</h1>
      <button on:click={hideThenShow}>Yeniden oynat</button>
    </header>
  );
}
```

## Sık yapılan hatalar

- `by: "char"` kullanmak: her karakter ayrı açılır ve titreme gibi görünür; varsayılan `"line"` kalsın.
- Çıkış oynatıp sonra `stop()` çağırmayı unutmak: satırlar gizli kalır.
- Animasyon sırasında pencere boyutu değişince satırların yeniden hesaplanmasını beklemek: satırlar başlangıçta bir kez
  ölçülür.
