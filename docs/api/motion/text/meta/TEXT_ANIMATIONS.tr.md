`TEXT_ANIMATIONS`, `march/motion/text` içindeki tüm metin animasyonlarının kataloğudur: her animasyon için bir kayıt içeren
(56 tane) düz, salt okunur bir dizi. Kaydın hangi aileye ait olduğunu, hangi ortak seçenekleri okuduğunu ve bazıları için
en iyi gösteren örnek metni söyler. Araçlar, belge sayfaları ve vitrin bundan üretilir; animasyonların kendisi onu hiç
içe aktarmaz, bu yüzden kullanmayan bir uygulamada maliyeti sıfırdır.

## Ne zaman kullanılır

- Metin animasyonları için bir seçici, galeri ya da deneme alanı yapıyorsanız (hepsini listeleyen açılır liste, önizleme
  ızgarası): `TEXT_ANIMATIONS` üzerinde dönün.
- Bir animasyon için hangi seçeneklerin göstermeye değer olduğunu bilmek istiyorsanız: `options` listesi `by`,
  `duration`, `stagger`, `easing` içinden hangilerini okuduğunu söyler.
- Bir animasyonu gerçekten çalıştırmak için onu `march/motion/text`'ten adıyla içe aktarın; katalog hiçbir şey oynatmaz.

## Nasıl çalışır

Animasyon paketine girmemesi için kendi alt yolundan içe aktarın:
`import { TEXT_ANIMATIONS } from "march/motion/text/meta"`. Her kaydın biçimi (`TextAnimMeta`):

- `name`: dışa aktarma adı, örneğin `"rise"` ya da `"typeLoop"`.
- `family`: `"enter"` (girişler; her biri `out: true` ile çıkış olarak da oynar), `"exit"` (explode: metin gizli
  biter; `out: true` ile giriş olarak oynar), `"loop"` (sürekli efektler),
  `"decorate"` (underline, highlight, strike, gradientSweep, strokeDraw), `"content"` (typewriter, scramble, counter,
  wordCycle…: görünen içeriği değiştirir) ya da `"interactive"` (magnetic, repel).
- `options`: sonucu etkileyen ortak seçenekler; `"by"`, `"duration"`, `"stagger"`, `"easing"` içinden. Girişler,
  çıkışlar ve döngüler dördünü de listeler; süslemeler `duration`, `stagger`, `easing`; çoğu içerik efekti yalnız `duration`;
  `typeLoop`, `wordCycle`, `morph` ve etkileşimliler hiçbirini listelemez.
- `sample` (isteğe bağlı): efekti en iyi gösteren metin. `"|"` bir döngünün kelimelerini ayırır
  (`"hızlı|küçük|erişilebilir"`); `splitFlap`, `counter` ve `odometer` sırasıyla bir saat, bir fiyat ve bir yıl taşır.

Sıra yukarıdaki ailelerin sırasıdır. Bir test, dışa aktarılan her animasyonun listede olduğunu doğrular.

## Örnek

```tsx
import { TEXT_ANIMATIONS } from "march/motion/text/meta";
import * as text from "march/motion/text";

function Gallery() {
  let $family = "enter";
  const names = () => TEXT_ANIMATIONS.filter((a) => a.family === $family);

  // Play an animation by name on the preview element
  const play = (name: string, el: HTMLElement) => {
    const run = (text as Record<string, unknown>)[name] as (el: HTMLElement) => unknown;
    run(el);
  };

  return (
    <ul>
      <For each={names()}>
        {(a) => <li on:click={(e) => play(a().name, e.currentTarget)}>{a().sample ?? "March"}</li>}
      </For>
    </ul>
  );
}
```

## Sık yapılan hatalar

- `march/motion/text`'ten (animasyon girişinden) almaya çalışmak: `march/motion/text/meta` alt yolunu kullanın.
- Diziyi değiştirmek: paylaşılan, salt okunur veridir.
- `options`'ın animasyonun kabul ettiği her seçeneği listelediğini sanmak: yalnız sonucu değiştiren dördünü listeler;
  `delay`, `from`, `out`, `iterations`, `keep` ve `essential` çoğu animasyonda yine çalışır.
