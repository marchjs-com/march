`HADI_RING`, BottomNav'ın Create düğmesinin etrafındaki halkanın varsayılan renk listesidir: HADİ'nin dört marka rengi,
adın her harfi için bir tane: **H**eyecan (turuncu), **A**ktivite (mavi), **D**ostluk (yeşil), **İ**letişim (mor). Her biri
`var(--m-brand-…, #yedek)` biçiminde yazılmış dört CSS renginden oluşan düz bir `readonly string[]`'tir. Yani
`--m-brand-orange`, `--m-brand-blue`, `--m-brand-green` ve `--m-brand-purple` token'larını tanımlayan bir tema halkayı
kendiliğinden yeniden renklendirir; böyle bir temanın olmadığı sayfada özgün hex değerleri kullanılır.

## Ne zaman kullanılır

Çoğu zaman gerekmez. `ring` verilmediğinde `BottomNav` bunu kullanır. Varsayılanın üstüne kurmak istediğinde içe aktar:
renkleri yeniden sıralamak, birini çıkarmak ya da aynı dört rengi kendi süslemende (ilerleme halkası, hikâye çerçevesi)
kullanıp Create düğmesiyle uyumlu tutmak gibi.

## Nasıl çalışır

Yalnızca veridir: dizi reaktif değildir ve çalışma zamanında dondurulmuş da değildir; salt okunur say, değiştirmeden önce
kopyala (`[...HADI_RING].reverse()`). `BottomNav` listeyi konik bir degradeye çevirir ve halka dikişsiz kapansın diye
ilk rengi sona tekrar ekler. `ring` içindeki renk token'ları (`"brand-orange"`, `"primary"`) temanın CSS değişkenine
çözülür; başka her şey yazıldığı gibi CSS rengi olarak kullanılır.

## Örnek

```tsx
import { BottomNav, HADI_RING } from "march/ui";

// Same four colours, but starting with blue and turning the other way around the ring
const ring = [...HADI_RING].reverse();

export function Nav(props: { tabs: any[]; tab: string; onTab: (id: string) => void }) {
  return <BottomNav items={props.tabs} value={props.tab} onChange={props.onTab} onCreate={() => {}} ring={ring} />;
}
```

## Sık yapılan hatalar

- Dışa aktarılan diziyi değiştirmek (`HADI_RING.push(…)`): uygulamadaki her BottomNav bunu paylaşır. Önce kopyala.
- `HADI_RING`'i renk token'ı bekleyen bir bileşene vermek: içinde token adları değil, CSS `var()` metinleri vardır.
- Create düğmesi olmadan halka beklemek: halka Create düğmesine aittir; o da yalnız `onCreate` ya da `createActions`
  verildiğinde vardır.
