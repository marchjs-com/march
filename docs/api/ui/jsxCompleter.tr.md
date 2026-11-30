`jsxCompleter(options)`, bir `CodeEditor`'ın `complete` işlevini tek bir JSX etiketi için kurar. Biri `<Button ` yazarken
listelediğin prop adlarını (`variant`, `icon`, `disabled`) önerir; `variant="` yazılınca o prop'un izinli değerlerini
önerir. Prop'ları veri olarak tanımlarsın ve ayrıştırıcı yazmadan çalışan bir otomatik tamamlama elde edersin. Oyun
alanları ve "bir bileşenin prop'larını düzenle" panelleri için tasarlanmıştır.

## Parametreler

`options`:

- `tag` — tamamlanacak etiket adı, örn. `"Button"`, ya da onu döndüren bir işlev (etiket değişebiliyorsa). Noktaya izin
  verilir (`"Menu.Item"`). `tag` yoksa her açılış etiketi aynı prop'larla tamamlanır.
- `props` — `JsxProp` listesi ya da onu döndüren bir işlev (liste duruma göre değişebilsin diye). Her biri:
  - `name` — prop adı.
  - `hint` — satırın yanında gösterilen kısa not (tür, ne yaptığı).
  - `values` — izinli dize değerleri. Satırı seçmek `name=""` yazar, imleç tırnakların içinde kalır ve değerler hemen
    önerilir.
  - `value` — tırnaklı değer yokken addan sonra yazılan: `"={plus}"`, `"={false}"`. Çıplak bir prop için
    (`disabled`) boş bırak.

## Dönüş değeri

`<CodeEditor complete={…} />` için bir `(ctx) => CodeCompletion | null` işlevi. İmleç o adın açılış etiketinin içinde
değilse `null` döndürür; böylece başka tamamlayıcılarla birleştirebilirsin.

## Nasıl çalışır

İmleçten önceki metinde kapanış `>`'ı olmayan bir `<Tag …` arar. `name="…"` tırnaklarının içinde o prop'un, yazılanla
başlayan `values` değerlerini önerir. Etiketin başka yerlerinde, geçerli kelimeyle başlayan prop adlarını, zaten
yazılmış olanları atlayarak ve en fazla 9 satır olacak şekilde önerir. Liste bir boşluktan sonra, bir ad yazılırken ya
da Ctrl+Space ile açılır. `{…}` ifadelerinin içinde ve bilinmeyen bir prop'un tırnaklı değerinde tamamlamaz.

## Örnek

```tsx
import { CodeEditor, jsxCompleter } from "march/ui";

function ButtonPlayground() {
  let $code = "<Button ";
  return <CodeEditor bind:value={$code} lang="tsx"
    complete={jsxCompleter({
      tag: "Button",
      props: [
        { name: "variant", hint: "look", values: ["primary", "secondary", "ghost", "danger"] },  // variant="…"
        { name: "size", hint: "height", values: ["sm", "md", "lg"] },
        { name: "icon", hint: "icon before the label", value: "={plus}" },                       // icon={plus}
        { name: "loading", hint: "boolean", value: "={false}" },
        { name: "disabled", hint: "boolean" },                                                   // bare prop
      ],
    })} />;
}
```

## Sık yapılan hatalar

- Bileşenini tanımasını beklemek: yalnızca listelediğini önerir. Senkron kalsın diye listeyi bileşeninin üst verisinden
  üret.
- Tırnak içeren bir değer yazmak: yazılan niteliğin tırnakları eşleştirmeyi bozar.
- Liste değişirken (bir prop diğerine bağlıyken) düz dizi vermek: bunun yerine işlev ver; her istekte okunur.
