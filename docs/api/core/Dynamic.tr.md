`Dynamic`, **çalışma zamanında seçtiğin** bir bileşeni (ya da HTML etiketini) çizer. Çizilecek şeyi `component`'e,
ona aktarılacak prop'ları da yanına verirsin; o çizer. `component` değişince eskisi atılır, yenisi çizilir.

## Ne zaman kullanılır

- Gösterilecek bileşen veriye bağlıysa: türü `"text" | "date"` olan bir form alanı, bir CMS bloğu, içeriği listede
  saklanan bir bileşen olan sekme.
- Etiket adı bir prop'a bağlıysa: `<Dynamic component={$level > 1 ? "h3" : "h2"}>`.
- Bileşeni yazarken biliyorsan doğrudan `<Chart />` yaz. Koşullu birkaç bilinen seçenek için `If` ya da `Switch`.
  Bileşenin kodunu gerektiğinde yüklemek için `march/lazy`'deki `lazy`.

## Nasıl çalışır

`Dynamic` bir fonksiyon döndürür; bu yüzden March onu canlı bölge olarak ele alır. İçeride `props.component`'i (izlenerek)
okur ve çizer:

- **metin**: o HTML etiketi, `h(tag, rest)` ile oluşturulur (`"h3"`, `"section"`);
- **bileşen fonksiyonu**: `h(Component, rest)`; bileşen her bileşen gibi bir kez çalışır;
- **`null`, `undefined` ya da `false`**: hiçbir şey.

`component` düz değer, sinyal ya da fonksiyon (`MaybeFn`) olabilir. Değiştiğinde önceki çıktı kaldırılır, sahibi yok edilir
(etkiler, dinleyiciler ve `onCleanup` çalışır) ve yenisi oluşturulur.

`rest`, `component` dışındaki tüm prop'lardır (`children` dahil). Prop'lar **canlı getter** olarak aktarılır: bileşen
çizilirken okunmazlar; bu yüzden aktarılan bir prop'un okuduğu sinyal bileşenin kendi okumalarını yerinde günceller,
bileşeni yeniden yaratmaz. Yalnız `component` değişince yeniden çizilir.

Bileşenin gövdesi `untrack` altında çalışır: kurulurken okuduğu sinyaller `Dynamic`'i yeniden çizdirmez.

## Prop'lar

- `component` — çizilecek şey: etiket adı, bileşen ya da hiçbir şey için `null` / `undefined` / `false`. Değer, sinyal ya
  da fonksiyon. Zorunlu.
- diğer tüm prop'lar — çizilen etikete ya da bileşene canlı getter olarak aktarılır (değişen değer, yeniden çizim
  olmadan ona ulaşır).

## Örnek

```tsx
import { Dynamic } from "march";

function TextInput(props: { label: string }) { return <label>{props.label} <input type="text" /></label>; }
function DateInput(props: { label: string }) { return <label>{props.label} <input type="date" /></label>; }
const fields = { text: TextInput, date: DateInput };

function FormField(props: { type: keyof typeof fields; label: string }) {
  // a different component per type; it is swapped when `type` changes
  return <Dynamic component={fields[props.type]} label={props.label} />;
}

function Heading(props: { level: number; children?: unknown }) {
  // a tag chosen at runtime
  return <Dynamic component={`h${props.level}`}>{props.children}</Dynamic>;
}
```

## Sık yapılan hatalar

- Bileşenin kendisi (`component={Chart}`) yerine bileşen **çağrısını** (`component={Chart()}`) vermek.
- Seçenekler bilindiği halde buraya uzun bir `If`/`else if` zinciri koymak: `Switch` daha okunaklıdır.
- `component` değişince eski bileşenin durumunun kalmasını beklemek: yeni bir örnektir.
- Aktarılan bir prop'u bileşenin başında bir kez okuyup saklamak (`const label = props.label`): o kopya sinyali artık
  izlemez. Prop'u kullanıldığı yerde oku.
