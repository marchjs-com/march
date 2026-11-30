`Appear`, bir `Presentation` sırasında tek tek görünmesini istediğiniz öğe grubunu işaretler. Listenin her doğrudan alt
öğesi bir adımdır: slayt hiçbiri görünmeden başlar, her "ileri" basışı (ok tuşu, Space, ileri düğmesi) sıradaki bir öğeyi
daha gösterir; hepsi göründükten sonra sunum sonraki slayta geçer. Geri giderken öğeler ters sırayla yeniden gizlenir.

`Appear` tek başına yalnızca biçimlendirilmiş bir sarmalayıcıdır (varsayılan olarak `<ul class="m-appear">`). Davranış
çevresindeki `Presentation`'dadır: o, slaytın içindeki her `.m-appear` öğesini bulur ve alt öğelerini adım sayar.

## Ne zaman kullanılır

- Konuşurken tek tek tanıtmak istediğiniz madde ya da cümleler: bir `Slide` içinde **Appear**.
- Bir slaytın tek hamlede görünmesi: bu zaten bir `Slide`'dır; sarmalayıcı gerekmez.
- Tuşa basış yerine kaydırmayla belirmesi gereken içerik (normal bir web sayfası): `Reveal`.

## Nasıl çalışır

- `as` sarmalayıcı etiketini seçer: `ul` (varsayılan), `ol`, `div` ya da başka bir etiket. İçine uygun alt öğeleri koyun
  (liste için `<li>`).
- Adım, sarmalayıcının doğrudan alt öğesidir. Bir slaytta birden çok `Appear` varsa adımları toplanır: belge sırasına
  göre art arda çalışırlar.
- `effect` bir adım gösterildiğinde nasıl girdiğini belirler: `up` (varsayılan, belirirken yaklaşık yarım satır yükselir),
  `fade`, `scale` (%80'den büyür) ya da `none` (hareketsiz belirir). Azaltılmış harekette adım doğrudan görünür.
- Henüz gösterilmemiş adımlar gizlidir; gösterilenler `is-shown` sınıfını taşır.
- `Presentation` dışında adımları süren bir şey yoktur, gizli kalırlar. `Appear`'ı yalnız slaytların içinde kullanın.
- Sunum yazdırıldığında her adım kendi sayfasında görünür. Konuşmacı görünümündeki sıradaki slayt önizlemesi de onları
  gösterir.

## Prop'lar

- `children` — adımlar; her alt öğe bir adımdır.
- `as` — sarmalayıcı etiketi (varsayılan `"ul"`).
- `effect` — `"up"` (varsayılan), `"fade"`, `"scale"` ya da `"none"`.
- `class` — sarmalayıcıya ek CSS sınıfı (metin, dizi ya da nesne).

## Örnek

```tsx
import { Presentation, Slide, Appear } from "march/landing";

function Deck() {
  let $slide = 0;
  return <Presentation bind:index={$slide} label="Quarterly review">
    <Slide layout="content" notes="Pause after each point.">
      <h2>What we shipped</h2>
      {/* each <li> appears on its own step */}
      <Appear effect="fade">
        <li>Offline mode</li>
        <li>Faster search</li>
        <li>Dark theme</li>
      </Appear>
    </Slide>
    <Slide layout="title"><h2>Questions?</h2></Slide>
  </Presentation>;
}
```

## Erişilebilirlik ve klavye

Gizli adımları ekran okuyucular görünene kadar okumaz. Sunucu slaytlardaki tuşların aynısını kullanır (göstermek için
Sağ, Aşağı, Space, Page Down; gizlemek için Sol, Yukarı, Page Up); ayrı bir tuş yoktur.

## Sık yapılan hatalar

- `Appear`'ı `Presentation` dışında kullanmak: öğeler gizli kalır.
- Öğeleri bir öğeye daha sarmak (`<ul><div><li>…</li><li>…</li></div></ul>`): tek `div` tek adım olur. Adımlar doğrudan
  alt öğelerdir.
- İlk basışta slaytın değişmesini beklemek: adım kaldığı sürece "ileri" bir adım gösterir; slayt yalnız sonuncudan sonra
  değişir.
