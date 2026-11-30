`MORPH_ICONS`, herhangi birinin diğerine dönüşebileceği biçimde çizilmiş hazır ikon dış hatlarından küçük bir kümedir:
`play`, `pause`, `menu`, `close`, `plus`, `check` ve `minus`. Her değer 24 x 24 viewBox için bir SVG yol `d` metnidir.
Bir `<path>`'in `d`'si olarak ve **morphIcon**'un hedef adları olarak kullanırsın.

## Ne zaman kullanılır

- Bilinen bir şekille başlayan dönüşen ikon: `<path d={MORPH_ICONS.menu} />`.
- Bu şekiller arasında dönüşmek: `morphIcon(path, "close")` (ad burada aranır).
- Sıradan sabit ikon: ikon takımını (`march/icons`) kullan; bu dış hatlar dönüşmek için vardır, tam bir ikon kütüphanesi
  değildir.
- Bunlarla dönüşecek kendi şekillerin: aşağıdaki deseni kopyala.

## Nasıl çalışır

Her şekil üç kapalı dört noktalı dörtgenden oluşur (`M ... L ... L ... L ... Z`, üç kez). Bir çubuk bir dörtgendir, oynat
düğmesinin yarım üçgeni başka biri. Daha az parçaya ihtiyaç duyan şekiller fazla dörtgenleri merkezdeki (12, 12) tek bir
noktaya çökertir; böylece görünmezler. Her ikonun komutları tıpatıp aynı olduğu için iki ikon sayı sayı ara değer alır:
yeniden örnekleme yok, sallanma yok; her çubuk kayar, döner ve kalınlaşarak diğerine dönüşür.

Değerler dolgulu dış hatlardır (`fill="currentColor"` kullan, stroke yok). Nesne `as const`'tur ve `MorphIconName` tipi
(`"play" | "pause" | ...`) dışa açılmıştır; böylece koddaki adlar denetlenir.

| Ad | Görünümü | Parçaları |
|---|---|---|
| `play` | sağa bakan üçgen | iki dörtgen ve gizli bir nokta |
| `pause` | iki dikey çubuk | iki dörtgen ve gizli bir nokta |
| `menu` | üç yatay çizgi | üç çubuk |
| `close` | çarpı | iki çapraz çubuk ve gizli bir nokta |
| `plus` | artı | iki çubuk ve gizli bir nokta |
| `check` | onay işareti | iki çubuk ve gizli bir nokta |
| `minus` | yatay çizgi | bir çubuk ve iki gizli parça |

## Dönüş değeri

Düz bir metin nesnesidir, `Record<MorphIconName, string>`; bir anahtarı okumak onun `d`'sini verir.

## Örnek

```tsx
import { MORPH_ICONS, morphIcon, type MorphIconName } from "march/motion";

// A hamburger that becomes a close cross when the menu opens.
function MenuToggle(props: { open: boolean; onToggle: () => void }) {
  let path: SVGPathElement | undefined;
  let last: MorphIconName = "menu";
  const click = () => {
    props.onToggle();
    last = last === "menu" ? "close" : "menu";
    morphIcon(path!, last);
  };
  return <button aria-label="Menu" aria-expanded={props.open} on:click={click}>
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
      <path ref={(el) => { path = el; }} d={MORPH_ICONS.menu} />
    </svg>
  </button>;
}
```

## Sık yapılan hatalar

- Yola dolgu vermeyip yalnızca çizgi (stroke) vermek: bunlar dolgulu şekillerdir; yalnızca çizgili yol dış hatlarını ince
  çizer.
- Zincire yapısı farklı, elle çizilmiş bir ikon katmak: yeniden örnekleme sayesinde yine çalışır ama hareket iki
  `MORPH_ICONS` arasındaki kadar temiz olmaz.
- Nesneyi değiştirmek: salt okunur say.
