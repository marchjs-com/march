`morph(from, to, options?)`, bir elemanı başka bir elemanın içinden büyütür. Klasik örnek: bir düğmenin diyaloğa
"dönüşmesi", küçük bir resmin büyük resme ya da bir kartın ayrıntı paneline açılması. Yeni eleman, eskisinin kutusunun tam
üstünde başlar ve kendi son kutusuna genişler; böylece göz, biri kaybolup diğeri çıkıyormuş gibi görmek yerine tek bir
nesneyi izler. Buna kap dönüşümü (container transform) ya da paylaşılan eleman geçişi de denir.

Hedefi önce son yerinde yerleştirirsin (görünür, DOM'da, gerçek boyutunda); `morph` iki elemanı ölçer, hedefi kaynağın
kutusundan kendi kutusuna canlandırır ve hedef görünürken kaynağı gizler. Motorun `Playback` nesnesini döndürür; yani her
animasyon gibi beklenebilir, durdurulabilir, geri çevrilebilir ve iptal edilebilir.

## Ne zaman kullanılır

- Bir denetim panel, diyalog, sayfa ya da menü açıyor ve panelin denetimden çıkmasını istiyorsun: **morph** (kapatmak
  için **morphBack**).
- Küçük resim büyük resme dönüşüyor (aynı içerik, farklı boyut): `mode: "scale"` ile **morph**.
- Tüm bir sayfa, tıklanan bağlantıdan büyüyor: yönlendirici varyantı **morphPage**.
- Aynı elemanı yerleşimdeki iki nokta arasında taşımak: **animate** ile FLIP ya da `pageTransitions` içinde paylaşılan
  eleman (`data-m-shared`).
- Yalnızca şekil ya da ikon değişiyorsa: **shapeMorph** / **morphIcon**.

## Nasıl çalışır

İki eleman `getBoundingClientRect()` ile ölçülür (merkez, boyut, köşe yarıçapı, arka plan rengi). İki kip vardır:

- `"clip"` (varsayılan): hedef, merkezi kaynağın merkezine gelecek biçimde kaydırılır ve `clip-path: inset(...)` ile
  kaynağın boyutuna, kaynağın köşe yarıçapıyla kırpılır. Animasyonda kırpma tam kutuya açılır, hedef yerine gider ve köşe
  yarıçapı kendi değerine döner. İkisinin de görünür ama farklı bir arka plan rengi varsa renk de geçiş yapar. İçerik
  **esnetilmez**, ortaya çıkarılır; hedefin doğrudan alt öğeleri sürenin %30'undan itibaren belirir (`fadeContent`).
- `"scale"`: FLIP. Hedefin tamamı, içeriğiyle birlikte kaynağın kutusundan kaydırılıp ölçeklenir (`transform: translate()
  scale()`). Aynı resmin iki görünümü için doğru; yazı için yanlış, çünkü yazı ezilir.

Varsayılan olarak kaynak, morph başladığı anda gizlenir (`visibility: hidden`), böylece iki şeyi birden görmezsin.
**morphBack** onu geri gösterene kadar gizli kalır. Varsayılan zamanlama `duration: 520`, `easing: "expo"`, `fill: "none"`:
animasyon bitince hedefte hiçbir şey kalmaz, kendi gölgesi ve yarıçapı geri görünür.

Eleman başına tek morph çalışması vardır: iki elemandan birinde daha yeni bir `morph` / `morphBack`, eskisini önce durdurur
(etkileri kaldırılır, gizlediği kaynak yeniden gösterilir); hızlı tekrarlı tıklamalar animasyonları üst üste yığmaz.

## Parametreler

- `from` - büyütmenin çıkacağı eleman (düğme, küçük resim). Görünür ve yerleşmiş olmalı.
- `to` - büyüyen eleman. Zaten son yerinde ve boyutunda olmalı, `display: none` olmamalı.
- `options` - `animate`'in kabul ettiği her şey (`duration`, `easing`, `delay`, `autoplay: false` ...) ve ek olarak:
  - `mode` - `"clip"` (varsayılan) ya da `"scale"`.
  - `hideSource` - `to` görünürken `from`'u gizle. Varsayılan `true`.
  - `fadeContent` - yalnızca clip kipi: kutu büyüdükten sonra `to`'nun alt öğelerini belirt. Varsayılan `true`.

## Dönüş değeri

`autoplay: false` değilse zaten oynayan bir `Playback`. `await` ile bekle ya da `.finished` kullan.

## Örnek

```tsx
import { morph, morphBack, nextFrame } from "march/motion";

function Compose() {
  let $open = false;
  let fab: HTMLButtonElement | undefined;
  let sheet: HTMLElement | undefined;

  const open = () => {
    $open = true;
    // after the sheet is in the DOM at its final size, grow it out of the button
    nextFrame(() => morph(fab!, sheet!));
  };
  const close = async () => {
    await morphBack(sheet!, fab!);   // shrink back into the button, which is shown again at the end
    $open = false;                   // only now remove the sheet
  };

  return <div>
    <button ref={(el) => { fab = el; }} on:click={open}>Compose</button>
    <If when={$open}>
      <section class="sheet" ref={(el) => { sheet = el; }}>
        <h2>New message</h2>
        <button on:click={close}>Close</button>
      </section>
    </If>
  </div>;
}
```

## Sık yapılan hatalar

- `to` DOM'a girmeden ya da `display: none` iken `morph` çağırmak: boyutu 0 ölçülür ve animasyon hiçlikten başlar. Önce
  göster, sonra morph et.
- `morphBack`'i çağırırken diyaloğu aynı anda kaldırmak: `finished` sonrasında kaldır.
- Kaynağın kendiliğinden geri gelmesini beklemek: `morph` sonrası, `morphBack` (ya da o elemanlarda daha yeni bir morph)
  gelene kadar gizli kalır. Görünür kalsın istiyorsan `hideSource: false` ver.
- Aynı anda hedefi kendin canlandırmak (`transform`, `clip-path`): süre boyunca bu iki özelliğin sahibi morph'tur.
