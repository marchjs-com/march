`LogoCloud`, "güvenenler" şeridir: küçük bir başlığın altında bir sıra müşteri ya da ortak logosu. Onları bir ızgarada
dizer ya da sonsuz bir şerit olarak akıtır ve varsayılan olarak her logoyu tek bir sönük renge çeker; böylece hiçbir marka
diğerlerinin üstüne çıkmaz. Bir bakışta sosyal kanıttır ve genelde hero'nun hemen altında durur.

## Ne zaman kullanılır

- Müşteri, ortak, basın ya da entegrasyon logoları: **LogoCloud**.
- İsim ve yüzlü yazılı alıntılar: `Testimonials`.
- Öne çıkan rakamlar: `StatsBand`.
- Logo olmayan, kayan rastgele içerik şeridi: `march/ui` içinden `Marquee`.

## Nasıl çalışır

Her logo `{ name, src?, width?, height?, node?, href? }` biçimindedir. `name` zorunludur: erişilebilir addır.

- `src` ile: `Picture` ile çizilen bir görsel. Alanın ayrılması ve görseller yüklenirken sayfanın zıplamaması için
  `width` ve `height` verin.
- `node` ile: görsel yerine verdiğiniz herhangi bir düğüm, örneğin satır içi bir SVG.
- İkisi de yoksa: `name` metin olarak, hızlı bir yer tutucu logo yazısı gibi çizilir.
- `href` ile: logo bir bağlantı olur (düğüm logosu `aria-label`'ı `name`'den alır).

`variant`:

- `grid` (varsayılan): sığdığı kadar sütunda eşit hücreler (en küçük hücre genişliği yaklaşık 9 rem); hücreler art arda
  belirir (`reveal`: varsayılan `"fade"`, herhangi bir Reveal efekti, `{ from, to }` ya da `"none"`). Logolar üzerine
  gelince parlar.
- `marquee`: sonsuz bir şerit. Sıra, ekrandan geniş olana kadar tekrarlanır, kenarları yumuşaktır; ekran dışındayken durur,
  `speed` piksel/saniyedir (varsayılan 40), azaltılmış hareket onu sabit tutar ve kopyalar ekran okuyuculardan gizlenir;
  yani her ad bir kez okunur.

`mono` (varsayılan true) logoları tek bir sönük tonla boyar ve üzerine gelince tam renk verir; `mono={false}` onları olduğu
gibi gösterir. `title` üstteki küçük başlıktır ("Trusted by teams at").

## Prop'lar

- `logos` (zorunlu) — liste.
- `variant` — `"grid"` (varsayılan) ya da `"marquee"`. `speed` — marquee hızı.
- `title` — başlık (metin, düğüm ya da erişimci).
- `mono` — tek ton (varsayılan true). `reveal` — ızgara hücrelerinin girişi.
- `class` — köke ek sınıf.

## Örnek

```tsx
import { LogoCloud } from "march/landing";

function Trust() {
  return <LogoCloud
    title="Trusted by teams at"
    variant="marquee"
    speed={50}
    logos={[
      { name: "Atlas Bank", src: "/logos/atlas.svg", width: 120, height: 32, href: "/customers/atlas" },
      { name: "Nova Health", src: "/logos/nova.svg", width: 110, height: 32 },
      { name: "Kite Mobility", node: <svg viewBox="0 0 120 32" aria-hidden="true"><path d="M4 28 L20 4 L36 28 Z" /></svg> },
      // no image: the name is drawn as text
      { name: "Orbit" },
    ]}
  />;
}
```

## Erişilebilirlik ve klavye

Görsellerin `alt` metni `name`'den gelir. Bağlantılı logolar normal bağlantılardır. Marquee'de tekrarlanan kopyalar yardımcı
teknolojilerden gizlenir. İçeriği yalnız süs SVG'si olan logoların da anlamlı bir `name`'i olmalıdır.

## Sık yapılan hatalar

- Görsellerde `width` ve `height` vermemek: görseller yüklenirken şerit kayar.
- `mono`'da açık logoları açık sayfada kullanmak: ton temayı izler, ama renkli bir bantta tek renkli logolar kaybolabilir;
  kontrastı kontrol edin ya da `mono`'yu kapatın.
- Yavaş bir `speed` ile marquee'de çok sayıda logo: döngünün tekrarı uzun sürer; sırayı kısa tutun.
