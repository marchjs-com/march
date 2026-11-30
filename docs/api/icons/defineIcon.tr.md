`defineIcon(name, shapes, fill?)` kendi ikonunu oluşturur: 24'e 24'lük bir ızgara üzerinde bir ad ve şekil listesinden
oluşan küçük bir düz veri. `<Icon>`, `Button`, `NavMenu` ve `icon` prop'u olan her bileşen bunu çizebilir. Logo, marka
işareti ya da March setinde ve ikon paketlerinde bulunmayan herhangi bir simge için kullan.

## Ne zaman kullanılır

- Kendi çizimin (tasarım aracından aldığın SVG): **defineIcon**.
- March setinde zaten olan bir ikon: adıyla içe aktar (`import { users } from "march/icons"`).
- Lucide, Tabler, Phosphor gibi bir paketin ikonu: paketi kaydet ve `march/icons/packs`'ten `icon("lucide:user")`
  kullan.
- Renkli ya da çok renkli çizim: ikon tek renklidir (yazı rengini kullanır); bunun için `<img>` ya da satır içi SVG kullan.

## Nasıl çalışır

Fonksiyon donmuş bir `IconDef` döndürür: `{ name, d: [...], fill? }`. Henüz hiçbir şey çizilmez; çizim, bir bileşen
`svgIcon` / `paintIcon` çağırınca olur: bunlar `createElementNS` ile gerçek `<svg>` elementleri kurar (`innerHTML` yok;
Trusted Types altında güvenli). İkon `0 0 24 24` viewBox üzerinde, dolgusuz, `currentColor` çizgiyle, yuvarlak uç ve
köşelerle ve `--m-icon-stroke` kalınlığında çizilir (varsayılan 1.75; bazı temalar değiştirir). `name`, hata ayıklarken
işe yarayan `data-icon` özniteliğine yazılır. Çağrı "saf" işaretlidir; tanımlayıp hiç kullanmadığın ikonlar paketten
atılır.

## Parametreler

`shapes`'in her girdisi üç biçimden birinde bir metindir:

- Yol verisi: `"M4 6h16"`, herhangi bir SVG `d` değeri.
- Daire: `"o:cx,cy,r"`, örneğin `"o:12,12,9"`.
- Dikdörtgen: `"b:x,y,w,h,rx"`, örneğin `"b:3,3,18,18,3"` (`rx` köşe yarıçapı, yazılmayabilir).

Parametreler:

- `name` — ikonun adı; `data-icon`'da görünür.
- `d` — yukarıdaki şekillerin dizisi, sırayla çizilir.
- `fill` — varsayılan `false`: şekiller çizgi (kontur) olarak çizilir. `true` ise yazı rengiyle doldurulur ve çizgi
  kalkar (`m-svg-fill` sınıfı).

## Dönüş değeri

Donmuş bir `IconDef`. Şekil dizisi kopyalanır; ilk diziyi sonradan değiştirmenin etkisi olmaz.

## Örnek

```tsx
import { defineIcon, Icon } from "march/icons";
import { Button } from "march/ui";

// a stroked "bookmark" and a filled "dot"
const bookmark = defineIcon("bookmark", ["M6 3h12v18l-6-4-6 4z"]);
const dot = defineIcon("dot", ["o:12,12,5"], true);

function Saved() {
  return (
    <>
      <Button icon={bookmark}>Sonra kaydet</Button>
      <Icon of={dot} label="Çevrimiçi" size="lg" />
    </>
  );
}
```

## Sık yapılan hatalar

- 24'e 24'lük ızgaranın dışına çizmek: ikon kırpılır ya da kayar. Çizimini ızgaraya sığacak şekilde ölçekle.
- Yolun içine `fill="..."` ya da renk yazmak: şekiller rengini yazıdan alır; üst elemente `color` ver.
- Şekiller için dizi yerine tek bir metin vermek.
- Konturlu çizimde `fill: true` kullanmak: kapalı şekiller dolu lekeye döner; yalnızca alan olarak çizilmiş simgeler
  için kullan.
