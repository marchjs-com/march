`zoomThrough`, ileri uçuyormuş hissi veren bir sayfa geçişi stilidir: eski sayfa izleyiciye doğru büyür, bulanıklaşır ve
solar; yeni sayfa uzaktan gelir, netleşir ve normal boyutuna büyür. Geri giderken uçuş tersine döner. Bir kez kaydedip bir
rotada adını yazdığın hazır bir `PageVariant` nesnesidir.

## Ne zaman kullanılır

- Bir şeyin "içine" girmek (listeden ayrıntıya, genel bakıştan projeye) ya da etkileyici hissettirmesi gereken herhangi bir
  sayfa değişimi: `zoomThrough`.
- Sakin, yönlü bir değişim: `wipe` ya da yerleşik `slide`.
- Tıklanan öğeden büyüyen bir değişim: `circle` ya da `morphPage`.
- Hareket sırasında okunabilir kalması gereken çok metinli sayfalar: daha hafif bir şey (`fade`) kullan; bulanıklık süre
  boyunca iki sayfayı da yumuşatır.

## Nasıl çalışır

`zoomThrough`, `{ name: "zoom-through", frames }` biçimindedir; `meta.transition` içine yazılacak addaki tireye dikkat.
`usePageTransitions(zoomThrough)` ile kaydedilip yönlendirici geçişi `pageTransitions()` ile açılana kadar hiçbir şey
yapmaz.

İleri giden bir değişimde iki sayfa aynı anda canlanır:

- giden sayfa normalden `scale(1.5)`, opaklık 0 ve 6px bulanıklığa gider;
- gelen sayfa `scale(0.7)`, opaklık 0 ve 6px bulanıklıktan normale gelir.

Geri giderken tersi olur: giden sayfa `scale(0.7)`'ye küçülerek uzaklaşır, gelen sayfa `scale(1.5)`'ten gelir; sanki geri
uçuyormuşsun gibi. Kareler yalnızca `transform`, `opacity` ve `filter` içerir; tarayıcı sayfayı yeniden yerleştirmeden
canlandırabilir. Her sayfa geçişindeki motor kuralları geçerlidir: genel hız, "hepsini duraklat", ağır çekim ve azaltılmış
harekette anlık değişim. Süre ve yavaşlama eğrisi `pageTransitions()` ya da rotanın `meta.transition` nesnesinden gelir.

## Örnek

```ts
import { createRouter } from "march/router";
import { pageTransitions, usePageTransitions, zoomThrough } from "march/motion";

createRouter({
  routes: [
    { path: "/", load: () => import("./Projects") },
    // Opening a project flies "into" it; going back flies out again.
    { path: "/project/:id", load: () => import("./Project"), meta: { transition: { type: "zoom-through", duration: 650 } } },
  ],
});

usePageTransitions(zoomThrough);
pageTransitions({ type: "fade" }); // other routes keep the plain fade
```

## Sık yapılan hatalar

- `meta: { transition: "zoomThrough" }` yazmak: kayıtlı ad `"zoom-through"`'dur. Değişken adı ile geçiş adı farklıdır.
- `usePageTransitions(zoomThrough)` ile kaydetmeyi unutmak: yönlendirici bunun yerine kayma oynatır.
- İçerik ağırlıklı bir sitenin her rotasında kullanmak: yakınlaşma ve bulanıklık güçlüdür, sık gezinmede yorar. Bir iki
  anlamlı geçiş için sakla.
