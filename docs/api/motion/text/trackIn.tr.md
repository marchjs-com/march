`trackIn(el, options?)` metni satır satır gösterir: geniş harf aralığı daralır, bulanıklık açılır. Satır önce açık
aralıklı ve puslu başlar, sonra net ve normal aralıklı metne toplanır. Başlıklara sakin, sinematik bir açılış verir.

## Ne zaman kullanılır

- Odağa gelen bir başlık ya da slogan: **trackIn**.
- Satır değil kelimelerin odağa gelmesi: `blurIn`.
- Uzun metin için ucuz bir giriş: `fade`. `trackIn`, kompozitörde çalışmayan `letter-spacing` ve `filter`'ı
  canlandırır; bu yüzden kısa metinlerde kullanın.

## Nasıl çalışır

Metin **satırlara** bölünür (`by: "line"`). Satırlar, kelimelerin nerede kaydığı ölçülerek bulunur; sonuç öğenin o
anki genişliğine uyar. Her satırda `letter-spacing` `1em`'den `0em`'e, `filter` `blur(8px)`'ten `blur(0px)`'e,
`opacity` 0'dan 1'e gider.

Varsayılanlar: `duration` 900 ms, `easing` `"expo"`, satırlar arası `stagger` 160 ms. Tüm `TextOptions` geçerlidir
(`delay`, `from`, `out`, `iterations`, `keep`, `essential`, `easing`…). Harf aralığı satır genişliğini değiştirdiği için
satır oynarken kutusunun dışına taşabilir; parçalar alt satıra kaymaz (`white-space: nowrap`).

- Gerçek metin gizli bir kopyayla okuyuculara açık kalır; canlanan parçalar `aria-hidden`'dır.
- Giriş animasyonları sonunda düz metni geri koyar. `out: true` onu çıkış olarak oynatır ve satırları `stop()`'a kadar
  gizli tutar.
- Azaltılmış harekette bitiş durumuna atlar.

## Dönüş değeri

`playback`, `split`, `finished`, `replay()` ve `stop()` içeren bir `TextAnimation`.

## Örnek

```tsx
import { trackIn } from "march/motion/text";

function Tagline() {
  let line!: HTMLElement;

  const play = () => trackIn(line, { duration: 1200, delay: 200 });

  return (
    <section>
      <p bind:this={line} class="tagline">Yoluna çıkmayan yazılım</p>
      <button on:click={play}>Yeniden oynat</button>
    </section>
  );
}
```

## Sık yapılan hatalar

- Çok dar, `overflow: hidden` bir kutuda kullanmak: açılan harf aralığı başlangıçta kesilir.
- Uzun bir paragrafa uygulamak: tüm satırlar aynı anda bulanık olur; bunun yerine `by: "word"` ile `fade` ya da
  `rise` kullanın.
- Animasyon oynarken pencereyi yeniden boyutlandırmak: satırlar başlangıçta ölçüldü, yeniden gruplanmaz.
