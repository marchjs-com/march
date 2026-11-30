`Marquee` bir kayan yazıdır: ekranda olduğu sürece sonsuz döngüyle yana kayan bir içerik satırı; bir haber bandı
("Yeni: koyu tema · daha hızlı arama") ya da açılış sayfasındaki iş ortağı logoları şeridi gibi. Ayrı bir motor
değildir: `Marquee`, iki varsayılanı değiştirilmiş **OverflowText**'tir: `trigger="visible"` ve `mode="loop"`.
OverflowText'in her prop'u çalışır ve bu varsayılanları ezebilir.

## Ne zaman kullanılır

- Görünür olduğu sürece hareket etmesi gereken duyurular, haber bandı, borsa bandı tarzı satır: **Marquee**.
- Hep hareket etmesi ve genişliği doldurması gereken kısa bir logo ya da alıntı dizisi: `duplicate` ile **Marquee**.
- Yalnızca kesikken üzerine gelince ya da odakta kayması gereken etiket: **OverflowText** (varsayılan tetikleriyle).
- Kaçırılmaması gereken önemli bilgi: hareketli metne saklama; **Alert** ya da **Notice** kullan.

## Nasıl çalışır

`Marquee(props)`, `OverflowText({ trigger: "visible", mode: "loop", ...props })` çağırır; OverflowText sayfasındaki her
şey geçerlidir. Kısaca:

- Yalnızca ekrandayken (IntersectionObserver) **ve** içerik kutusundan genişken hareket eder. Sığan kısa bir metin
  Marquee içinde bile yerinde durur.
- Döngü kipinde içeriğin sonuna bir ayraç (varsayılan `"•"`) ve `aria-hidden`, etkisiz bir kopya eklenir; iz bir
  kopyanın genişliği kadar sabit hızla kayar ve yeniden başlar, böylece ek yeri görünmez. `pause` her turun başında
  bekletir (varsayılan 1000 ms; kesintisiz bant için `pause={0}`).
- `duplicate` ile içerik, kutudan geniş olana dek öğenin içinde tekrarlanır (`true`: gerektiği kadar kopya, en çok 24;
  sayı: tam o kadar). Kısa bir şerit de böylece döner.
- Animasyon hareket motoru üzerinden `transform` ile çalışır (genel hız ve "hepsini durdur" geçerlidir), ekrandan
  çıkınca iptal olur ve azaltılmış harekette hiç çalışmaz: içerik solmayla kırpık kalır, metnin tamamı `title`
  ipucunda olur.

## Prop'lar

OverflowText ile aynıdır. Kayan yazı için en önemlileri:

- `text` / `children` — içerik: dizgi ya da erişimci, veya herhangi bir düğüm (logolar, ikonlar, bağlantılar).
- `separator` — döngü kopyaları arasında: metin ya da düğüm, varsayılan `"•"`; hiçbir şey için `false` (logolar
  arasındaki boşluk CSS ile).
- `speed` — saniyede piksel, varsayılan `40`.
- `pause` — her turun başında bekleme, ms, varsayılan `1000`.
- `duplicate` — `true` ya da bir sayı: kısa içeriği genişliği dolduracak kadar tekrarlar.
- `trigger` — burada varsayılan `"visible"`; `"always"` ekran dışında da çalışır, `"hover"` onu yeniden üzerine gelme
  efektine çevirir.
- `mode` — burada varsayılan `"loop"`; `"bounce"` / `"once"` bunun yerine sona gidip döner.
- `disabled` — erişimci ya da boolean; durdurur ("animasyonları azalt" gibi bir kullanıcı ayarı için).
- `fade`, `delay`, `easing`, `play`, `host`, `class` — OverflowText'teki gibi.

## Örnek

```tsx
import { Marquee, Badge } from "march/ui";
import { For } from "march";

function Announcements(props: { items: () => string[] }) {
  // one line built from live data, moving while the bar is on screen
  return <div class="announce-bar">
    <Badge>New</Badge>
    <Marquee text={() => props.items().join("  ·  ")} separator="✦" speed={60} />
  </div>;
}

function Partners(props: { logos: { id: string; src: string; name: string }[] }) {
  // a short row repeated to fill the width, moving without stops
  return <Marquee duplicate separator={false} pause={0} class="partners">
    <For each={props.logos} key="id">{(l) => <img src={l().src} alt={l().name} height="32" />}</For>
  </Marquee>;
}
```

Logoların arasını birim üzerinde CSS ile aç: `.partners .m-marquee-unit { gap: 2rem; padding-inline-end: 2rem; }`.

## Erişilebilirlik ve klavye

Yalnızca ilk kopya erişilebilir; döngü ve tekrar kopyaları `aria-hidden` ve `inert` olduğundan ekran okuyucu içeriği
bir kez okur, Tab kopyalanmış bir bağlantıya hiç gelmez. Hareketli içerik birçok kişi için zor okunur: metni kısa ve
tekrar edilebilir tut, bir eyleme ulaşmanın tek yolunu asla içine koyma ve `disabled`'a bağlı bir ayar sun.
`prefers-reduced-motion` onu zaten durdurur.

## Sık yapılan hatalar

- Kısa bir metnin kaymasını beklemek: `duplicate` olmadan sığan içerik kaymaz. `duplicate` ekle.
- Kullanıcının tıklaması gereken bağlantı ya da düğmeleri hareketli şeride koymak: vurmak zordur ve kopyalar etkisizdir.
- Kopyaları ayırmak için her logoya ayrı kenar boşluğu vermek: son kopyanın ek yerinde boşluğu olmaz; bunun yerine
  `.m-marquee-unit` öğesini biçimlendir (gap ve sonda iç boşluk).
- Kayan yazıyı CSS `@keyframes` ve `animation: marquee` ile kurmak: azaltılmış hareketi, sağdan solu ve genel durdurmayı
  yok sayar.
