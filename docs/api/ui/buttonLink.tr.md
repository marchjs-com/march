`buttonLink(attrs, to, body)`, düğme görünümlü bir denetimi `<button>` yerine bağlantı olarak çizer. `Button` ve
`IconButton`, onlara `href` verdiğinde bunu çağırır. İki tür bağlantı arasında seçim yapar:

- **yönlendiricinin `Link`'i**: uygulama `march/router`'ı içeriyorsa ve adres uygulama içindeki bir yolsa
  (`"/settings"`). Tıklayınca sayfa yenilenmeden, istemci tarafında değişir;
- **düz `<a>`**: adres dışarıdaysa (`https:` ya da `mailto:` gibi bir şemayla ya da `//` ile başlıyorsa) veya
  uygulamada hiç yönlendirici yoksa. Tarayıcı bağlantıyı olağan şekilde izler.

Yönlendirici geç bağlanır (`dom/link` içindeki `routerLink()`); bu yüzden `href`'li bir Button, yönlendiriciyi
kullanmayan bir pakete onu eklemez.

Kendi düğme benzeri denetimini çizen bileşen yazarları için dışa açılmış iç bir yapı taşıdır. Uygulama kodunda
`<Button href="…">` ya da `<IconButton href="…" label="…">` kullan.

## Parametreler

- `attrs` — elementin öznitelikleri (`class`, `aria-*`, işleyiciler…). `Link`'e ya da `<a>`'ya geçer.
- `to` — adres: bir `ButtonHref` (uygulama yolu ya da `şema:…` metni) veya onu veren bir erişimci. `href` özniteliği
  canlı kalır.
- `body` — bağlantının içeriği (ikon, etiket).

## Dönüş değeri

Çizilen düğüm: yönlendirici `Link`'inin çıktısı ya da bir `<a>` elementi.

## Örnek

```tsx
import { buttonLink } from "march/ui";

function TileLink(props: { href: string; title: string; active?: boolean }) {
  // same internal / external choice as Button href; the class stays live
  return buttonLink({ class: () => (props.active ? "tile is-active" : "tile") }, () => props.href, <strong>{props.title}</strong>);
}
```

## Sık yapılan hatalar

- `to`'yu çalışırken iç yol ile dış adres arasında değiştirmek: elementin türü oluşturulurken bir kez seçilir (adresin
  kendisi canlı kalır). Tür değişecekse yeni bir element çiz.
- Sonuçta `disabled`'ın çalışmasını beklemek: bağlantının devre dışı durumu yoktur.
