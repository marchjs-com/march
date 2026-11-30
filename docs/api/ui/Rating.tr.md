`Rating`, bir puan vermek ya da göstermek için bir yıldız (ya da başka bir işaret) sırası çizer: bir ürün yorumu, bir
yanıtın kalitesi, bir otelin 4,3 ortalaması. Düzenlenebilirken küçük bir radyo grubudur: kişi bir yıldıza tıklar ya da
ok tuşlarını kullanır; üzerine gelmek tıklamadan önce puanı önizler. Salt okunurken kesirleri gösterebilir — 4.5
beşinci yıldızın yarısını doldurur — bu da onu ortalamalar için ve, dolgu sayıyı kesintisiz izlediğinden, canlandırılmış
bir sayaç için uygun kılar.

## Ne zaman kullanılır

- Tek tıkla verilen, küçük sabit ölçekte bir puan (1–5, 1–10): **Rating**.
- Bir ürünün ya da yorumun yanında ortalama puanı göstermek: `readonly`'li **Rating**.
- Geniş ya da sürekli aralıkta bir değer (0–100, fiyat): **Slider** ya da **NumberInput**.
- Evet / hayır ya da beğeni: **Toggle** ya da `pressed`'li bir **Button**.

## Nasıl çalışır

Bileşen bir kez çalışır ve her biri `role="radio"` olan `max` adet düğme tutan, `role="radiogroup"` bir `span`
döndürür. Kendi değerini tutmaz: `value` ne diyorsa onu gösterir; kişi bir puan seçince `setValue`'yu (`bind:value`
verir) ve `onChange`'i çağırır. Yani yıldızlar tıklamayla ancak puanı geri yazarsan değişir — `bind:value` ile ya da
`onChange` içinde.

- Değer en az `n - 0.25`'e ulaşınca yıldız dolu olur; değerin yalnız bir kısmını kapladığı yıldız o kesre kırpılır
  (`--m-rating-part`). `4.3` ile dört yıldız dolu, beşincinin %30'u çizilir.
- İşaretçi bir yıldızın üzerindeyken ona kadar olan yıldızlar daha açık bir tonda görünür (`is-hovering`); gruptan
  çıkınca yine değer görünür.
- `aria-checked` ve Tab durağı tam yıldıza yuvarlanmış değeri izler (en az ilk yıldız).
- `readonly` her yıldızı devre dışı bir düğmeye çevirir, üzerine gelmeyi, tuşları ve tıklamaları durdurur, değeri
  görünür tutar.
- Her işaret iki katmandır, boş ve dolu; `icon` / `iconOn` bunların yerine geçer, `animate={false}` üzerine gelince
  büyümeyi ve aradaki geçişi kaldırır.

## Prop'lar

- `value` — `number` ya da erişimci; kesirli olabilir. `0` ya da verilmemişse dolu yıldız yoktur.
- `setValue` / `bind:value` — seçilen puanı geri yazar.
- `onChange` — `(score) => void`, seçilen tam sayıyla çağrılır.
- `max` — işaret sayısı (varsayılan `5`).
- `readonly` — yalnız göster.
- `size` — `"sm"`, `"md"` (varsayılan), `"lg"`.
- `label` — grubun erişilebilir adı (varsayılan "Rating").
- `starLabel` — `(n, max) => string`, her işaretin adı (varsayılan "3 of 5", çevrilir).
- `icon` — boş işaret: `march/icons`'tan bir ikon ya da `(n) => node`; `iconOn` — dolu işaret (yalnız `icon`
  verildiyse varsayılanı `icon`'dur, yoksa dolu yıldız).
- `animate` — üzerine gelince büyüme ve geçiş olmaması için `false`.
- `class` — gruba. Renk `m:color`'dan gelir (varsayılan temanın birincil rengi).

## Olaylar

Kişi bir yıldıza tıklayınca ya da klavyeyle gezince `onChange(score)` (her radyo grubundaki gibi değer odağı izler).

## Örnek

```tsx
import { Rating } from "march/ui";
import { heart } from "march/icons";

function ReviewCard(props: { average: number; count: number; rate: (n: number) => void }) {
  let $mine = 0;
  return <div class="review">
    {/* an average: fractions fill part of a star */}
    <Rating value={props.average} readonly size="sm" label={`Average ${props.average} of 5`} />
    <span>{props.count} reviews</span>
    {/* the person's own score, saved on every change */}
    <Rating bind:value={$mine} onChange={(n) => props.rate(n)} label="Your rating" />
    {/* hearts in the danger colour, ten of them */}
    <Rating value={7} max={10} readonly icon={heart} m:color="danger" starLabel={(n, max) => `${n} out of ${max}`} />
  </div>;
}
```

## Erişilebilirlik ve klavye

Grup, `label` ile adlandırılan bir `radiogroup`'tur; her işaret "3 of 5" diye adlandırılan bir `radio`'dur, geçerli
puanda `aria-checked` vardır. Tab sırasında yalnız bir işaret bulunur. ← → (sağdan sola sayfalarda aynalanır), ↑ ↓,
Home ve End hem taşır hem seçer; uçlardan öteye dolanmaz. Salt okunur işaretler devre dışı düğmelerdir; puan yine
okunur ama değiştirilemez.

## Sık yapılan hatalar

- `value={4}` verip tıklamaların onu değiştirmesini beklemek: Rating durum tutmaz; `bind:value` kullan ya da
  `onChange` içinde yaz.
- Kişinin yarım yıldız seçmesini beklemek: seçimler tam sayıdır; kesirler gösterim içindir.
- Ortalama ile kişinin kendi puanına aynı `label`'ı vermek: hangisi olduğunu söyle ("Average", "Your rating").
- Yalnız `iconOn` vermek: boş işaret yıldız çerçevesi kalır; `icon`'u da ver.
