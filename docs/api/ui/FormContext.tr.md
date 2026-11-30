`FormContext`, bir formun kendini içindeki her şeye verdiği anahtardır. `<Form>` (`useForm`'dan), bir `<Wizard>` ya da
bir düzenleme formu sayfadayken denetleyicisini (değerleri, hataları ve şemayı tutan nesne) bu anahtar altında sağlar.
İçeride herhangi bir yere konan `<Field name="email">` denetleyiciyi bunun üzerinden bulur; formu her alana tek tek
geçirmen bu yüzden gerekmez.

## Ne zaman kullanılır

- Uygulama kodunda: neredeyse hiç. Kendi bileşeninden çevreleyen forma ulaşmak için bu bağlamı okuyan, tipli
  `useFormContext()`'i (`march/ui`) kullan.
- Form gibi davranması gereken bir bileşen yazarken (alanları saran özel bir adım bileşeni):
  `provide(FormContext, form)` yaz ki içindeki alanlar çalışsın.
- Alanları normal kullanırken: `<Field name="…">`'ı `<Form>`'un içine koy; başka bir şey gerekmez.

## Nasıl çalışır

Bir bağlam (context) anahtarıdır: `{ id: Symbol("m.form"), defaultValue: null }` nesnesi. March bağlamları bir bileşenin
içinde `useContext(anahtar)` ile okunur, `provide(anahtar, değer)` ile verilir; değer o bileşenin içinde çizilen her şeye
görünür ve bileşen kaldırılınca gider. Varsayılanı `null`'dır: hiçbir formun dışında `useContext(FormContext)` `null`
verir ve `form` prop'u olmayan, çevresinde form da bulunmayan bir `Field` bağımsız, etiketli bir denetim olarak çalışır.

Kimler sağlar:

- `useForm()`'un `<Form>`'u
- `<Wizard>` (tüm adımları tek formu paylaşır)
- düzenleme formu

`Field` önce kendi `form` prop'una bakar, yoksa bu bağlama düşer.

## Dönüş değeri / değer

Bir fonksiyon değil, düz bir nesne: `{ id: symbol, defaultValue: FormController | null }`. `useContext` ve `provide`'a
ver.

## Örnek

```tsx
import { FormContext, useForm } from "march/ui";
import { provide, useContext } from "march";

function EmailBlock() {
  // reads the nearest form; null when used outside one
  const form = useContext(FormContext);
  return <p>{form ? "Part of a form" : "Standalone"}</p>;
}

// a custom wrapper that makes its children belong to a form
function FormScope(props: { form: ReturnType<typeof useForm>; children?: unknown }) {
  provide(FormContext, props.form);
  return <div>{props.children}</div>;
}
```

## Sık yapılan hatalar

- `provide`'ı bileşen gövdesinin dışında (bir olay işleyicisinde) çağırmak: bağlanacak bir kapsam yoktur.
- İç içe bir formun dıştakiyle birleşmesini beklemek: en yakın sağlayıcı kazanır; içteki alanlar yalnızca iç formu görür.
- Modül kapsamında okumak: bağlamlar yalnızca sağlayıcının içinde bir bileşen çizilirken vardır.
