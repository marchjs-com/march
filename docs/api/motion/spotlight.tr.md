`spotlight`, bir küme kartı tek bir ışık kaynağından, yani işaretçiden aydınlatır. Fare bir bölümün üzerinde gezinirken
ona yakın her kart, işaretçinin tam altındaki noktadan parlar; işaretçi iki kartın arasındaki boşlukta olsa bile. Işık
gruba yayılan tek bir spot gibi görünür; modern ürün sayfalarındaki efekt budur. Yardımcı yalnızca işaretçiyi izler ve
değer yazar; parıltının kendisi CSS'tir.

## Ne zaman kullanılır

- Fareye birlikte tepki vermesi gereken özellik kartları, fiyat kademeleri ya da karolar ızgarası: **spotlight**.
- Tek öğe içinde kendi işaretçisini izleyen parıltı: `glare` ile `hoverParallax` eylemi ya da kendi işaretçi
  işleyiciniz.
- Kartlara bağlı olmayan sayfa geneli efekt: özel CSS.

## Nasıl çalışır

`spotlight(root, { selector })`'ı bir kapsayıcı (belge ya da bir öğe) ve kartların CSS seçicisiyle çağırırsınız.
`root` üzerinde `pointermove` ve `pointerleave`'i, ayrıca kaydırmayı dinler (sabit fare altında sayfa kayarsa ışık
izlesin) ve işini hareket saatinde kare başına en çok bir kez yapar. Her geçişte:

- kartları `querySelectorAll` ile bulur (sonradan eklenen kartlar da dahil);
- önce hepsini ölçer, sonra yazar (yerleşim zorlaması yok);
- işaretçiye `reach` px içindeki (kartın kutusuna uzaklık, içindeyse 0) her kart için işaretçinin kart içindeki
  konumunu `--m-spot-x` ve `--m-spot-y` özel özelliklerine (px) yazar ve `is-lit` sınıfını ekler; diğer kartlar
  `is-lit`'ini kaybeder;
- her karta bir kez `m-spotlight` sınıfını ekler: `motion.css`'teki hazır görünüm (değişkenleri okuyan radyal parıltı).
  Kartları kendiniz biçimlendirmek için `look: false` verin ve `--m-spot-x` / `--m-spot-y`'yi okuyun.

Dokunmatik işaretçiler yok sayılır (üzerine gelme yoktur). Dönen değer yardımcıyı durdurur, dinleyicileri kaldırır ve
`is-lit`'i temizler.

## Parametreler

- `root` — işaretçi olaylarını alan `Document` ya da `Element`.
- `options.selector` — kartların CSS seçicisi (zorunlu).
- `options.reach` — kartın aydınlanması için işaretçiye en çok px uzaklık, varsayılan 340.
- `options.look` — her karta eklenen sınıf (varsayılan `"m-spotlight"`) ya da hiçbiri için `false`.
- `options.litClass` — aydınlanan kartların sınıfı, varsayılan `"is-lit"`.
- `options.xVar`, `options.yVar` — özel özelliklerin adları, varsayılan `--m-spot-x`, `--m-spot-y`.

## Dönüş değeri

`() => void`: efekti durdurur.

## Örnek

```tsx
import { spotlight } from "march/motion";

function Features(props: { items: { title: string; text: string }[] }) {
  // one light for all cards inside this section; removed with the section
  const light = (section: HTMLElement) => spotlight(section, { selector: ".feature", reach: 280 });
  return (
    <section class="features" use:light>
      {props.items.map((f) => <article class="feature"><h3>{f.title}</h3><p>{f.text}</p></article>)}
    </section>
  );
}
```

## Sık yapılan hatalar

- `root` olarak çok küçük bir öğe vermek: işaretçi olayları yalnızca içindekilere ulaşır; tüm kartları saran bir
  kapsayıcı ya da `document` verin.
- Kendi parıltı CSS'inizi yazıp `look`'u varsayılanda bırakmak: ikisi birden uygulanır; `look: false` verin.
- Dokunmatik ekranlarda çalışmasını beklemek: dokunma bilerek yok sayılır.
