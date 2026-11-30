`ScrollStory`, kullanıcı kaydırırken bir hikâye anlatır. Büyük bir görsel (medya sütunu) metnin yanında sabit kalır;
metin adımları kayarken görüntü alanının ortasına en yakın adım etkin olur, görseli çapraz solarak gelir, sayfa noktaları
onu izler ve tüm bölüm o adımın rengine bürünebilir. Her cümlenin kendi illüstrasyonu, grafiği ya da arayüz parçası
olduğu ürün turlarına ("planla, kur, yayınla") uygundur.

## Ne zaman kullanılır

- Metnin ve görselin birlikte görülmesi gereken yönlendirmeli bir dizi: **ScrollStory**.
- Sabitleme olmadan, aynı bölümler art arda: **SiteSection** ya da **FeatureGrid**.
- Kaydırmayla dolan çizgili tarihli girdiler: **Roadmap**.
- Farklı hızlarda kayan görseller: **Parallax**.

## Nasıl çalışır

Bileşen bir `<section class="m-story">` kurar: sabit bir sütun (`.m-story-pin`: tüm görselleri içeren sahne ve noktalar)
ve bir adım sütunu (`.m-story-steps`: adım başına bir `<article>`).

- **Etkin adım.** Her kaydırma karesinde merkezi görüntü alanının merkezine en yakın adım etkin olur (`active`
  sinyali). Eşleşen görsel `is-active` alır, noktalar (PageDots, dekoratif) sırayı gösterir ve değiştikçe
  `onStep(index)` çağrılır (başlangıçta ilk adım için de bir kez).
- **Geçiş.** Görsel değişimi hareket motorunun takasını kullanır: `"rise"` (varsayılan), `"fade"`, `"none"` ya da kendi
  `(incoming, outgoing, direction) => void` işlevin. Yeni adım eskisinden aşağıdaysa `direction` `1`'dir.
- **Renk.** `theme` ile (varsayılan `true`) bölüm `data-m-color`'ı etkin adımın `color` değerine ayarlar; CSS arka planı
  geçirir.
- **Dar yerleşim.** Bölümün kendi genişliği 820 px altındaysa (telefon ya da dar sütun; pencereye değil bölüme göre
  ölçülür) hiçbir şey sabitlenmez: her görsel adım kartının içinde metnin üstüne taşınır, `is-stacked` konur ve çapraz
  geçiş olmaz; böylece görsel ve sözleri hep birlikte görünür.
- `media` değeri metin (emoji, kelime) olan adım, sahnenin ortasında büyük çizilir.

## Prop'lar

- `steps` — `{ title, body?, media, color? }` dizisi. `media` herhangi bir düğüm ya da metin; `color` bir tema renk
  token'ıdır.
- `side` — medya sütununun tarafı: `"end"` (varsayılan) ya da `"start"`.
- `theme` — `false` bölümün boyanmasını durdurur.
- `onStep` — `(index) => void`.
- `dots` — `false` görselin altındaki noktaları gizler.
- `numbers` — her başlığın üstündeki numara: `true` (varsayılan "01", "02" …), `false` ya da `(index) => node`.
- `transition` — `"rise"` · `"fade"` · `"none"` · işlev (yukarıya bak).
- `class` — bölüme ek sınıf.

## Örnek

```tsx
import { ScrollStory } from "march/landing";

function Tour() {
  let $step = 0;
  return <>
    <ScrollStory
      onStep={(i) => { $step = i; }}
      steps={[
        { title: "Plan", body: "Sketch the app and its data.", media: <img src="/tour/plan.png" alt="Planning board" />, color: "brand-blue" },
        { title: "Build", body: "Write components, see them live.", media: <div class="demo-editor">live preview</div>, color: "brand-green" },
        { title: "Ship", body: "One command publishes it.", media: "🚀" },
      ]}
    />
    <p class="sr-only">Step {$step + 1}</p>
  </>;
}
```

## Erişilebilirlik ve klavye

Tüm metin adımları okuma sırasında normal içeriktir; ekran okuyucu hikâyenin tamamını okur. Geniş yerleşimde o an
gösterilmeyen görseller `aria-hidden`'dır; yığılı yerleşimde tüm görseller erişilebilir. Adım numarası ve noktalar
dekoratiftir. Görsel medyalara anlamlı `alt` ver. Adımların içine koyduğundan başka Tab ile gidilecek bir şey yoktur.

## Sık yapılan hatalar

- Görüntü alanından çok daha uzun adımlar: "ortaya en yakın" kuralı geç döner; adımları ekrandan kısa tut.
- Küçük ekranda sabit yerleşime güvenmek: bölüm genişliği 820 px altındayken kartlarla değişir.
- Hikâyeyi `overflow: hidden` bir kapta kullanmak: yapışkan sabitlemeyi bozar.
- Kritik içeriği yalnız renge bağlamak: `color` süstür.
