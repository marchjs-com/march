`PercentInput`, yüzdeler için hazır ayarlanmış `NumberInput`'tur. Kullanıcı `12,5` yazar ve `12,5 %` görür; kodun ise
çoğu hesabın ve API'nin beklediği kesri, `0.125`'i saklar (`price * (1 - rate)`). `fraction={false}` ile yüzdeleri düz
sayı olarak tutan API'ler için `12.5` saklar. Alanın çerçevesinin içinde bir `%` işareti durur ve en fazla 2 ondalık
yazılabilir.

## Ne zaman kullanılır

- Oranlar, indirimler, vergi, ilerleme hedefleri, bir bütünün payları: **PercentInput**.
- Sürükleyerek seçilen bir yüzde (saydamlık, ses): **Slider**.
- Para tutarı: **MoneyInput**; başka bir birim: `suffix` ile **NumberInput**.

## Nasıl çalışır

`PercentInput(props)`, `NumberInput`'u şu canlı ezmelerle çağırır:

- `scale` — `100` (gösterilen = saklanan × 100); `fraction={false}` ile `1`.
- `suffix` — her zaman `"%"`.
- `decimals` — `props.decimals`, yoksa `2` (**gösterilen** sayının ondalıkları: `12,25 %`).

Gerisi NumberInput'unkidir: dile duyarlı yazma (`12,5` ya da `12.5`), sayı oluşturmayan karakterlerin ya da `max`'ı aşan
rakamların reddi, ArrowUp / ArrowDown için `step` (gösterilen birimde: `step={5}` %5'tir), boş alan için `null`.

`min` ve `max` **saklanan** birimdedir: varsayılan kesir biçiminde "%0 ile %100 arası" `min={0} max={1}` demektir;
`fraction={false}` ile `min={0} max={100}`.

## Prop'lar

**NumberInput**'un tüm prop'ları ve:

- `fraction` — `true` (varsayılan) %12,5 için `0.125` saklar; `false` `12.5` saklar.
- `decimals` — yazılan ve gösterilen ondalıklar. Varsayılan `2`.
- `min`, `max` — saklanan birimde sınırlar (yukarıya bak).
- `step` — yüzde puanı olarak ok adımı. Varsayılan `1`.

`suffix` ve `scale`'i hazır ayar belirler; senin verdiğin değerler değiştirilir.

## Örnek

```tsx
import { PercentInput } from "march/ui";
import { Field } from "march/forms";

function Discount(props: { price: number }) {
  // stored as a plain percent number (see Common mistakes)
  let $rate: number | null = 15;
  const final = () => props.price * (1 - ($rate ?? 0) / 100);
  return <>
    <Field label="Discount" help="0 to 90 %">
      <PercentInput bind:value={$rate} fraction={false} min={0} max={90} step={5} />
    </Field>
    <p>Final price: {final().toFixed(2)}</p>
  </>;
}
```

## Erişilebilirlik ve klavye

NumberInput gibi: Field'ıyla etiketlenen bir metin girdisi, telefonlarda ondalıklı tuş takımı, metin geçersizken
`aria-invalid`, adımlamak için ArrowUp / ArrowDown. `%`, çerçevenin içinde düz metindir ve alanla birlikte okunur.

## Sık yapılan hatalar

- **Bu sürümdeki bilinen sorun:** varsayılan kesir biçiminde (`scale` 100) alandan çıkmak ve ok tuşları saklanan kesri
  tam sayıya yuvarlar; `0.125` (%12,5) `0` olur ve %50'den ArrowUp %100'e atlar. Yuvarlama yanlış birimde yapılıyor.
  Düzeltilene kadar `fraction={false}` kullan (örnekteki gibi) ve 100'e kendin böl.
- Kesir biçiminde `max={100}` yazmak: sınır saklanan birimdedir, %10.000'e izin verir. `max={1}` kullan.
- `%`'nin değerin parçası olmasını beklemek: değer bir sayıdır; işaret yalnızca çizilir.
