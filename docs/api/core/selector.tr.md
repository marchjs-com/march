`selector(source)` "bu satır seçili olan mı?" sorusunu ucuza yanıtlar. Ona güncel seçimi veren bir fonksiyon verirsin,
o da sana `isSelected(key)` döndürür. `isSelected(kendi id'si)` çağıran bir satır yalnızca kendi yanıtı değişince
(seçilince ya da seçimi bırakınca) yeniden çalışır. Bin satırlık listede bir satırı seçmek bin satırı değil iki satırı,
eskiyi ve yeniyi, uyandırır.

## Ne zaman kullanılır

- Tam bir öğenin (ya da anahtar başına bir öğenin) "güncel" olduğu liste: seçili satır, etkin sekme, açık akordeon
  öğesi, üzerine gelinen kart.
- Çok satırın her biri `$selected === row().id` karşılaştırması yapıyorsa. Düz karşılaştırmada her değişimde her
  satırın bağlaması yeniden çalışır; `selector` ile yalnızca değişen iki satır çalışır.
- On-onbeş öğelik kısa listede gerekmez; düz karşılaştırma yeterli ve daha basittir.
- Aynı anda çok sayıda seçili öğe: bir sinyalde `Set` tut ve `has(id)` sor, ya da store kullan.

## Nasıl çalışır

`selector`, `source`'u izleyen içsel bir `effect` oluşturur (şu anki sahibe aittir, yani bileşenle birlikte durur).
Değer değişince yalnızca önceki anahtarın ve yeni anahtarın okuyucularını haberdar eder. Bir bağlama, `computed` ya da
`effect` içinde çağrılan `isSelected(key)`, *o kodu yalnızca o anahtara* abone eder; reaktif kod dışında yalnızca güncel
yanıtı döndürür. Bir anahtarın aboneliği son okuyucusu gidince kaldırılır. Yanıt `equals(key, güncel)`'dir.

## Parametreler

- `source` (`() => T`): güncel seçimi döndürür, örneğin `() => $selectedId`. İçsel effect içinde okunur, yani okuduğu her
  sinyal sayılır.
- `equals` (`(key, value) => boolean`, varsayılan `Object.is`): bir anahtarın seçimle nasıl eşleştiği. Anahtarlar nesne
  olduğunda ya da gevşek karşılaştırma istediğinde fonksiyon ver. Yanıt hesaplanırken kullanılır; hangi satırların
  uyanacağı ise anahtarın kimliğine göre belirlenir.

## Dönüş değeri

`(key: T) => boolean`: sınama fonksiyonu. Her satırın anahtarıyla çağır.

## Örnek

```tsx
import { selector, For } from "march";

function Inbox(props: { mails: { id: number; subject: string }[] }) {
  let $selected = 0;
  // one selector for the whole list
  const isSelected = selector(() => $selected);

  return <ul>
    <For each={props.mails} key="id">
      {(mail) => (
        <li class:active={isSelected(mail().id)} on:click={() => { $selected = mail().id; }}>
          {mail().subject}
        </li>
      )}
    </For>
  </ul>;
}
```

## Sık yapılan hatalar

- Her satırın içinde selector yaratmak: bir kez, `<For>`'un dışında yarat ve fonksiyonu paylaş.
- `isSelected`'ı bir kez çağırıp boolean'ı saklamak (reaktif olmayan bir yerde `const on = isSelected(id)`): bu anlık
  görüntüdür. Bağlamanın içinde çağır.
- Fonksiyon yerine değer vermek (`selector($selected)`): `source` `() => $selected` olmalıdır.
