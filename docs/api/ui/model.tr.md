`model(props, varsayılan)`, bir form denetiminin değerini almak için çağırdığı fonksiyondur. Metin girdisi gibi bir
denetim dört şekilde kullanılabilir: `bind:value={$name}` ile, `value` olarak bir sinyalle, canlı bir `value` ve
`onChange` işleyicisiyle ya da kimsenin izlemediği düz bir başlangıç `value`'suyla. `model` bu farkı gizler: dördünde de
çalışan bir okuyucu ve yazıcı döndürür; denetimin kodu bir kez yazılır. Yalnızca kendi denetimini yazarken gerekir.

## Ne zaman kullanılır

- `bind:value`, `value`, `onChange` ve düz başlangıç değerini her March denetimi gibi (`TextInput`, `Select`,
  `ColorPicker`…) kabul etmesi gereken özel bir girdi bileşeni yazmak.
- Bir denetimi kullanmak: hiç çağırmazsın; yalnızca `bind:value` ya da `value` verirsin.
- Basit tek yönlü prop'lu bir bileşen (etiket, boyut): `props.x`'i doğrudan oku; `model`, bileşenin kendisinin de
  değiştirdiği değerler içindir.

## Nasıl çalışır

`model`, çağıranın `name` prop'unu (varsayılan `"value"`) nasıl verdiğine bakar ve bir kaynak seçer:

| Çağıranın yazdığı | Değerin kaynağı | `set` ne yapar |
|---|---|---|
| `bind:value={$x}` ya da canlı erişimciye derlenen `value={$x}` | erişimci | `setValue(v)`'yi (`bind:` yazar), sonra `onChange(v)`'yi çağırır |
| `value={birSinyal}` (bir sinyal nesnesi) | o sinyal | sinyali yazar, sonra `setValue` / `onChange` |
| `value="x"` (düz değer) ya da hiçbir şey | o değerle başlayan özel bir sinyal | onu günceller (denetim kendi durumunu tutar), sonra `onChange` |

Okuyucu, değer `null` ya da `undefined` ise varsayılanı döndürür. Özel sinyal `equals: false` ile oluşturulur; aynı
değeri yeniden yazmak da bildirim gönderir. Başka bir prop adı için yazıcı, `set` artı baş harfi büyük ad olarak aranır
(`name = "page"` → `setPage`).

## Parametreler

- `props` — bileşenin prop nesnesi (kopyası değil: üstündeki erişimciler canlı kalmalı).
- `def` — prop boşken kullanılan değer (`""`, `0`, `[]`…). Çağıran hiçbir şey vermediyse başlangıç değeri de odur.
- `name` — hangi prop modellenecek; varsayılan `"value"`.

## Dönüş değeri

`[get, set]` ikilisi. `get()` bir bağlamada ya da etkide okununca reaktiftir. `set(v)`, çağıranın verdiği kaynağı
günceller ve ardından onun `onChange(v)`'sini çağırır.

## Örnek

```tsx
import { model, type ControlProps } from "march/ui";

// a stepper: works with bind:value, value + onChange, or a starting value
function Stepper(props: ControlProps<number> & { step?: number }) {
  const [get, set] = model(props, 0);
  const step = () => props.step ?? 1;
  return <div class="stepper">
    <button type="button" on:click={() => set(get() - step())}>−</button>
    <output>{get()}</output>
    <button type="button" on:click={() => set(get() + step())}>+</button>
  </div>;
}

// let $qty = 1;   <Stepper bind:value={$qty} />
```

## Sık yapılan hatalar

- `model(props, …)`'ı çağırmadan önce `props`'u parçalamak (destructure): hangi tür prop olduğunu görmesi için özgün
  nesneye ihtiyacı var.
- Canlı bir `value` erişimcisi olup `onChange` ya da `bind:` yoksa `set` kaynağı değiştiremez: denetim takılmış gibi
  görünür. Yeni değeri üst bileşen geri yazmalıdır.
- `model`'in yanında `props.value`'yu doğrudan okumak: varsayılanı ve özel durumu atlarsın. Her zaman `get()` kullan.
