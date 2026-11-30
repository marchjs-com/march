`money()` bir para birimindeki tutar için maskedir. Para simgesini dilin koyduğu yere yazar, binlikleri ayırır ve ondalığı
para biriminin kullandığı kadarla sınırlar; `1234,5` → `₺1.234,50` olur.

## Ne zaman kullanılır

- Fiyat, bakiye ya da tek para birimindeki herhangi bir tutar: **money**.
- Kendi ön ek ya da son ekinle düz sayı: `march/mask`'ten `number({ prefix, suffix })`.
- Yüzde: **percent**. Birimli miktar (kg, km/sa): **unit**.

## Nasıl çalışır

`money`, ön ve son ekleri dil ile para biriminin `Intl.NumberFormat` çıktısından alan `number()` maskesidir.
`NumberMaskOptions` seçenekleri geçer (`min`, `max`, `negative`, `thousands`, `locale`…); ayrıca `currency` (ISO kodu,
varsayılan `"TRY"`) ve `decimals` (varsayılan: para biriminin kendi hanesi; TRY ve USD için 2, JPY için 0) vardır. Simge
dar olandır (`₺`, `$`, `€`). Türkçe ve İngilizcede rakamların önünde (`₺1.234,50`, `$1,234.50`), Almancada arkasında
(`1.234,50 €`) durur. Ondalık ve binlik ayırıcıları dile uyar; `,` ya da `.` yazmak ondalığı başlatır.

`fixed: true` (varsayılan) ile alandan çıkınca ondalıklar sıfırla tamamlanır: `12,5` → `₺12,50`. `max` onu aşacak rakamı
reddeder, `min` odak çıkınca uygulanır. `state.name` para birimi kodudur.

Ham değer düz sayı metnidir (`"1234.5"`). `maskValue="parsed"` ile değer `1234.5` sayısıdır, boşken `null`. Dil maske
oluşturulurken bir kez okunur.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { money } from "march/mask/presets";

export function Price() {
  let $price: number | null = 1234.5;
  return (
    <Field label="Fiyat">
      <TextInput bind:value={$price} mask={money({ currency: "TRY", min: 0 })} maskValue="parsed" />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Ham değeri bağlayıp metin üzerinde aritmetik yapmak; `maskValue="parsed"` kullan.
- Maske oluşturulduktan sonra uygulama dilini değiştirip biçimin uymasını beklemek; yeni maske oluştur.
- Hesaplar için parayı kayan noktalı sayı saklamak; verinde en küçük birimi (kuruş) tut.
