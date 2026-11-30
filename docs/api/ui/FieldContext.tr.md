`FieldContext`, `Field`'ın içindeki girdiye hangi **id**'yi kullanacağını, **etiket** öğesinin hangisi olduğunu, **geçersiz**
olup olmadığını ve hangi yardım / hata öğelerinin onu **tarif ettiğini** bildirdiği kanaldır. Bir bağlam anahtarıdır:
`Field` onun altına bir değer sağlar, aşağıdaki her denetim değeri `useContext(FieldContext)` ile okur. Yerleşik girdiler
bunu zaten yapar; dışa açılmasının nedeni kendi özel girdi bileşenini yazanlardır.

## Ne zaman kullanılır

- Kullanıcı bir `<Field>` içine koyduğunda doğru etiketlenmesi ve duyurulması gereken özel bir denetim (yıldız
  puanlama, renk örneği seçici) yazarken.
- Yerleşik bir girdi kullanırken: ona hiç dokunmazsınız; `TextInput`, `Select` ve diğerleri bunu sizin yerinize okur.
- Alanın değil formun durumunu okumak için: başka bir bağlam olan `useFormContext()` kullanın.

## Değerin biçimi

Hiçbir Field'ın dışında değer `null`'dır (bağlamın varsayılanı). İçeride bir nesnedir:

- `id`: denetimin ana öğesinin taşıması gereken id; `<label for>` ona işaret eder.
- `labelId`: `aria-labelledby` kullanan grup denetimleri için etiket öğesinin id'si.
- `invalid()`: alanın hata mesajı olduğu sürece true; `aria-invalid` için kullanın.
- `describedby()`: o anda var olan yardım ve hata öğelerinin boşlukla ayrılmış id listesi; `aria-describedby` için kullanın.

## Nasıl çalışır

Field çizilirken `provide(FieldContext, ctx)` çağırır; bağlam o Field'ın alt ağacına aittir. `useContext` geçerli
sahipten (kurulmakta olan bileşen) yukarı doğru yürür ve en yakın değeri döndürür; iç içe Field'lar kendi değerlerini görür.
Bileşeniniz **çalışırken** (fonksiyonun en üstünde) okuyun, sonradan bir geri çağırma ya da zamanlayıcı içinde değil; çünkü
aramanın geçerli sahibe ihtiyacı vardır. `invalid` ve `describedby` fonksiyondur, böylece tepkisel özniteliklerde kullanılabilir.

## Örnek

```tsx
import { useContext } from "march";
import { FieldContext, Field } from "march/ui";

// A custom control that cooperates with <Field>
export function StarInput(props: { value: number; onChange: (n: number) => void }) {
  const field = useContext(FieldContext);        // null when not inside a Field
  return (
    <div
      role="slider" tabindex="0"
      id={field?.id}
      aria-valuenow={() => props.value}
      aria-invalid={() => (field?.invalid?.() ? "true" : null)}
      aria-describedby={() => field?.describedby?.() || null}
    >
      {() => "★".repeat(props.value)}
    </div>
  );
}

// <Field label="Rating" error={$msg}><StarInput value={$stars} onChange={(n) => ($stars = n)} /></Field>
```

## Sık yapılan hatalar

- Bir olay işleyicisi içinde okumak: o zaman geçerli sahip yoktur ve `null` alırsınız. Bileşenin en üstünde okuyun.
- Her zaman dolu olduğunu varsaymak: Field dışında `null`'dır; isteğe bağlı zincirleme kullanın.
- Field taklidi için kendiniz `provide(FieldContext, ...)` yazmak: etiketi ve mesajları da çizen `<Field>` kullanın.
