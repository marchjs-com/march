`paintIcon(svg, def, cls?, label?)`, elindeki bir `<svg>` elementinin içine ikon çizer: öznitelikleri ayarlar ve
elementin çocuklarını ikonun şekilleriyle değiştirir. Aynı elementi yeniden kullandığı için canlı bir ikon DOM'da
değiştirilmeden değişebilir. `<Icon>` bunu bir etki içinde çağırır; `<svg>`'yi kendin yönettiğinde (özel bileşen, tuval
benzeri düzenleyici, tek bir önizleme elementini güncelleyen ikon seçici) sen çağırırsın.

## Ne zaman kullanılır

- Var olan bir `<svg>`'nin hangi ikonu gösterdiğini değiştirmek: **paintIcon**.
- Yeni bir element gerekiyorsa: bir tane oluşturup `paintIcon`'u çağıran **svgIcon**.
- JSX içinde en basit seçim, zaten reaktif yeniden boyayan `<Icon of={…} />`'dur.

## Nasıl çalışır

Elemente `viewBox="0 0 24 24"`, `class` (`cls`; ikonda `fill: true` varsa ayrıca `m-svg-fill`), `data-icon` (ikonun adı) ve
`focusable="false"` yazar. `label` varsa `role="img"` ve `aria-label` ekler, `aria-hidden`'ı kaldırır; yoksa `role` ve
`aria-label`'ı kaldırır, `aria-hidden="true"` yazar; yani etiketle ve etiketsiz yeniden boyamak elementi anlamlı ile süs
arasında geçirir. Sonra her şekil için bir SVG elementiyle (`<circle>`, `<rect>` ya da `<path>`; `createElementNS` ile,
`innerHTML` yok) `replaceChildren` çağırır. İkonun `paint` kancası varsa (paket ikonlarında vardır: ızgara, çizgi
kalınlığı, sağdan sola yansıtma) en son çalışır ve viewBox'ı değiştirebilir ya da sınıf ekleyebilir. `class` her
çağrıda bütünüyle değiştirilir; istediğin tüm sınıfları ver.

## Parametreler

- `svg` — içine çizilecek `<svg>` elementi.
- `def` — ikon (`IconDef`).
- `cls` — class özniteliği; varsayılan `"m-svg"` (temel stil: 1rem boyut, currentColor çizgi). Boyut sınıflarını kendin
  ekle (`"m-svg m-svg-lg"`).
- `label` — erişilebilir ad; süs ikon için verme.

## Dönüş değeri

Zincirleme için aynı `svg` elementi.

## Örnek

```ts
import { paintIcon, svgIcon, play, pause } from "march/icons";

// one <svg> for a play/pause toggle, repainted in place
const svg = svgIcon(play, "m-svg m-svg-lg", "Oynat");
let playing = false;

document.querySelector("#toggle")!.addEventListener("click", () => {
  playing = !playing;
  paintIcon(svg, playing ? pause : play, "m-svg m-svg-lg", playing ? "Duraklat" : "Oynat");
});
document.body.append(svg);
```

## Sık yapılan hatalar

- Özel `cls` verirken boyut sınıfını unutmak: tek başına varsayılan `"m-svg"` 1rem boyut verir.
- SVG ad alanından olmayan bir elementle (`createElement("svg")`) çağırmak: çizilmez. `svgIcon` ya da `createElementNS`
  kullan.
- `<svg>` içindeki kendi çocuklarının kalmasını beklemek: her çağrıda değiştirilirler.
