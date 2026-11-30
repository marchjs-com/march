`_prop(el, tag, key, value)` bir derleyici çıktı hedefidir: derlenmiş bir şablonun öğesine her türden tek bir JSX prop'unu
uygular. Düz class, olay ve öznitelikler için daha küçük yardımcılar vardır (`_cls`, `_on`, `_attr`); gerisini `_prop`
halleder ve `h()` her prop için onu kullanır. Prop'ları JSX'te yazarsınız, `_prop`'u çağırmazsınız. Şablonları yalnızca
küçük yardımcılara ihtiyaç duyan bir sayfa bu kodu hiç yüklemez.

## Neleri yönetir

`key` ne olacağını belirler. `_prop` çağrısı üreten kaynaklar:

- `ref={$el}` veya `ref={fn}`: sinyal öğeyi alır (`.set(el)`), fonksiyon öğeyle çağrılır.
- `on:click|prevent|stop|once|self|capture|passive|trusted={fn}`: değiştiricili doğrudan dinleyici. Bilinmeyen değiştirici
  hata fırlatır. İşleyiciler `batch()` içinde çalışır ve sahip temizlenince kaldırılır.
- Sinyalle `bind:value`, `bind:checked`, `bind:group`, `bind:this` (`bind:value={$name}`): form denetimi ile sinyali iki
  yönlü eşler. `number` / `range` girdisinde `value` sayı yazar (boşsa `null`); `bind:group` radio (bir değer) ve checkbox
  (dizi) ile çalışır.
- `class:name={cond}`: tek bir class'ı açıp kapatır.
- `use:action={arg}`: `action(el, arg)` bir kez çağrılır; fonksiyon ya da `destroy()` olan bir nesne döndürürse temizlikte
  çalışır.
- `transition:fade|slide|scale={opts}` (ve `march/motion`'ın kaydettikleri): giriş ve çıkışı canlandırır.
- `sx`: March'ın stil prop'u; `style={{ … }}`: CSS özelliklerinden oluşan nesne. Metin stil hata fırlatır (CSP).
- `value`, `checked`, `selected`, `indeterminate`, `muted`: öznitelik değil DOM özelliği olarak yazılır.
- Bir yöneticinin (manager) kaydettiği `when:mobile` ya da `command:save` gibi ad alanlı prop'lar.
- Geri kalan her şey `_attr`'a düşer.

`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML` ve `srcdoc` hata fırlatır: March HTML metni kaçış kapısı sunmaz.

## Parametreler

- `el` — öğe.
- `tag` — küçük harfli etiket adı.
- `key` — yazıldığı haliyle prop adı.
- `value` — prop değeri (class, öznitelik ve özelliklerde fonksiyon reaktif sayılır).

## Örnek

```tsx
export function NameField() {
  let $name = "";
  let $focused = false;
  // Each prop below reaches _prop: bind:value, class:focused, on:focus|passive and use:autofocus
  return (
    <input
      bind:value={$name}
      class:focused={$focused}
      on:focus|passive={() => ($focused = true)}
      on:blur={() => ($focused = false)}
      use:autofocus
    />
  );
}
const autofocus = (el: HTMLElement) => el.focus();
```

## Sık yapılan hatalar

- `bind:value={name}` ile düz değişken kullanmak: sinyal (bir `$` değişkeni) gerekir, yoksa geliştirmede hata verir.
- `style="color: red"`: `style={{ color: "red" }}` ya da `sx` kullanın.
