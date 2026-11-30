`deriveDark(light)` açık bir modun renklerinden koyu mod üretir; tema yazarı tek bir modu düzenler, makul bir ikincisini
alır. Temanın kimliğini (vurgu ve durum renkleri) korur, nötrleri yeniden kurar: vurguyla tonlanmış koyu bir zemin,
okunaklı metin ve sakin bir kenarlık. `draftFromColor` bunu kullanır; editörün Colors sekmesindeki "Make dark from light"
düğmesi de öyle.

## Ne zaman kullanılır

- Yalnız açık modu tasarlanmış yeni bir tema: **deriveDark**.
- Elle yapılmış bir koyu modun zaten varsa: onu koru; türetmeyi yalnız başlangıç noktası için kullan.

## Nasıl çalışır

Her şey `light.primary`'den ve açık moddaki durum renklerinden hesaplanır:

- `bg`, `surface` ve `raised`, vurguyla tonlanmış çok koyu nötrlerdir (`raised`, yüzeye %5 beyaz karışımıdır).
- `text` vurguyla tonlanmış kırık beyazdır; `muted`, metinle yüzeyin karışımıdır ve yüzeyde 4.5:1'e ulaşana kadar
  kaydırılır.
- `border`, metinle yüzeyin silik bir karışımıdır.
- `primary`, `special`, `success`, `warn`, `danger`, `info` ve sekiz `cat` rengi tonunu korur ama yeni yüzeyde 3:1'e
  ulaşana kadar açılır (`ensureContrast`).
- `solid` korunur, `onSolid` onun için yeniden seçilir (`onBrandFill`: beyaz, beyaz zor okunuyorsa koyuya yakın siyah).
- `stage` yeni `bg` olur. `mark`, `onMark` ve `glow` aynen taşınır; marka renkleri `color`'ını korur, `soft`
  varyantını bırakır (o açık yüzey için yapılmıştı).

## Parametreler

- `light` — açık modun `DraftColors` değeri.

## Dönüş değeri

Yeni bir `DraftColors`; girdi değişmez.

## Örnek

```ts
import { deriveDark, draftFromColor, contrastAudit } from "march/components/composite/theme-editor";

const draft = draftFromColor("#0e7490", "Ocean");
const dark = deriveDark({ ...draft.light, primary: "#7c3aed" });
console.log(contrastAudit(dark).filter((c) => !c.ok).map((c) => c.id)); // check what still needs a hand-made fix
```

## Sık yapılan hatalar

- Markaya tam uyan bir sonuç beklemek: iyi bir başlangıç noktasıdır; `contrastAudit` ile denetle, gözle düzelt.
- `primary`'si ayrıştırılamayan bir renk olan `light` vermek: karışımlar değişmemiş girdiye döner.
