`typeLoop(el, options?)` bir ifadeyi yazar, bekler, siler, sonra sıradaki ifadeyi yazar ve bunu sürekli tekrarlar.
"Uygulama / site / araç yapıyoruz" türü klasik başlık efektidir; imleç her zaman vardır.

## Ne zaman kullanılır

- Yazılıp silinen dönen bir ifade listesi: **typeLoop**.
- Bir kez yazılan tek ifade: `typewriter`.
- Dikey kayarak giren çıkan ifadeler (yazma yok, genişlik sabit): `wordCycle`; bulanıklıkla birbirine karışanlar:
  `morph`.

## Nasıl çalışır

İfadeler `options.words`'ten gelir; vermezseniz öğenin kendi metni `|` karakterinden bölünerek alınır (kırpılır, boş
parçalar atılır): `<span>hızlı|küçük|erişilebilir</span>`. Efekt görünen içeriği bir metin düğümü ve bir imleçle
(`span.m-tx-caret`) değiştirir; hareket motorundaki tek bir saat değeri hangi ifadenin hangi karakterlerinin
görüneceğini belirler.

- Yazma ve silme karakter başına `duration` ms sürer (varsayılan **70**). İfade yazıldıktan sonra `hold` ms (varsayılan
  **1200**) bekler; her ifadenin silindikten sonra yaklaşık 300 ms'lik bir dinlenmesi de vardır. `by`, `stagger` ve
  `from` yoktur: tüm ifade tek bir akıştır.
- `iterations` varsayılanı `Infinity`'dir; sayı verirseniz o kadar tam turdan sonra durur. `stop()` çağırana kadar
  bitiş durumunu korur (`keep: true`).
- Öğenin ekran okuyucu metni tüm ifadelerin `", "` ile birleşimi olur; okuyucu her tuş vuruşunu duymaz, listeyi bir kez
  duyar. Görünen metin `aria-hidden`'dır.
- Azaltılmış hareket: döngü başlangıçta durur (imleçli boş bir satır).
- Tüm motor animasyonları gibi "hepsini duraklat" ve ekran dışında duraklar.
- Karakterler grapheme'dir; Türkçe harfler ve emoji yarıdan kesilmez.

## Parametreler ve dönüş değeri

`options` bir `CycleOptions`'tır (`by`, `stagger` ve `from` olmayan `TextOptions`, artı `words?: string[]`, `hold?: number`
ve burada tek bir yazılan ya da silinen karakterin süresi olan `duration`). Bir `TextAnimation` döndürür;
özgün öğe metnini geri koymak için `stop()` çağırın.

## Örnek

```tsx
import { typeLoop } from "march/motion/text";
import { onCleanup } from "march";

function Headline() {
  let target!: HTMLElement;
  let anim: ReturnType<typeof typeLoop> | undefined;

  queueMicrotask(() => { anim = typeLoop(target, { words: ["fast apps", "small bundles", "accessible UIs"], hold: 1500 }); });
  onCleanup(() => anim?.stop());

  return <h1>Yapıyoruz: <span bind:this={target}>fast apps</span></h1>;
}
```

## Sık yapılan hatalar

- Bir ifadenin içinde `|` kullanmak: ayırıcıdır; bunun yerine `words` verin.
- `duration`'ı tüm döngünün uzunluğu sanmak: tek bir karakterin süresidir (varsayılan 70 ms). İfadeler `hold` kadar
  ekranda kalır.
- Bileşen kaldırılırken `stop()` çağırmayı unutmak: döngü durdurulana kadar çalışır.
