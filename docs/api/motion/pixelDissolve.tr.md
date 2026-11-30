`pixelDissolve`, yönlendirici için bir sayfa geçişi varyantıdır: yeni sayfa solmak ya da kaymak yerine, bir resim karelerle
dolduruluyormuş gibi hücre hücre belirir. Retro ve oyuncu bir görünümdür; iş uygulamalarından çok oyunlara, portfolyolara
ve yaratıcı sitelere yakışır.

Bir `PageVariant` değeridir, `{ name: "pixel", frames }`. Kaydet, sonra bir rotanın `meta.transition`'ında `"pixel"` adını
yaz. Dışa aktarma adı ile geçiş adı farklıdır.

## Ne zaman kullanılır

- Bir vitrin ya da oyun sitesinin bölümleri arasında oyuncu, dijital bir açılış: **pixelDissolve**.
- Sakin, genel bir değişim: varsayılan `fade` ya da **curtain** / **wipe**.
- Rota başına varyant seçmek: `meta.transition`; tüm adlar için **PAGE_VARIANTS**'a bak.

## Nasıl çalışır

Sayfa alanı 12 sütun ve 8 satırlık bir ızgaraya bölünür (96 hücre). Yeni sayfa, her hücreyi içeren tek bir
`clip-path: polygon(...)` ile kırpılır; "açık" hücre tam boyutta çizilir, "kapalı" hücre bir noktaya çöker; böylece her
adımda nokta sayısı aynıdır. Hücreler 12 eşit adımda (adım başına yaklaşık 8 hücre) sabit, karıştırılmış bir sırayla
açılır; sayfa pırıl pırıl belirir. Sıra sabit bir tohumla üretilir, yani aynı geçiş her seferinde birebir aynı görünür
(testler ve ekran görüntüleri tekrarlanır).

Adım değişimleri ani olur (her anahtar kare `steps(1, end)` kullanır) ve geçişe verdiğin süre 12 adıma yayılır. İleri
giderken yeni sayfa üstte olur ve belirir; geri giderken ayrılan sayfa ters sırayla dağılır ve önceki sayfayı gösterir. Etki
metin yönünü yok sayar (RTL'de yansımaz). Azaltılmış hareket ve "hepsini durdur", her geçişte olduğu gibi değişimi anlık yapar.

## Prop'lar

Yok: bir bileşen değil, bir değerdir. Zamanlamayı `pageTransitions({ duration })` ile ya da rotanın `meta.transition`
nesnesiyle ver. Yaklaşık 500 ile 800 ms doğru görünür; daha kısası titreme gibi okunur.

## Örnek

```tsx
import { pageTransitions, usePageTransitions, pixelDissolve } from "march/motion";

usePageTransitions(pixelDissolve);
pageTransitions({ type: "fade" });

// src/pages/level-2.tsx: this route uses the pixel dissolve, with its own duration
export const meta = { transition: { type: "pixel", duration: 700 } };
export default () => <main><h1>Level 2</h1></main>;
```

## Sık yapılan hatalar

- `type: "pixelDissolve"` yazmak: kayıtlı ad `"pixel"`'dir.
- Kaydı (`usePageTransitions`) atlamak: ad bilinmez ve varsayılan geçiş oynar.
- Sık ziyaret edilen büyük bir panelde kullanmak: bir araç değil, bir vurgudur ve yorabilir.
