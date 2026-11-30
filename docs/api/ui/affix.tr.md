`affix(props, el)`, bir girdi öğesinin sol ve sağına, ortak bir çerçevenin içinde isteğe bağlı metin ya da ikon koyan küçük
bir yapı taşıdır: sayının önünde para birimi (`₺ 120`), arkasında birim (`72 kg`), web adresinin önünde `https://`.
TextInput, NumberInput, PasswordInput ve diğer metin benzeri girdiler bunu içeriden çağırır; hepsinin `prefix` ve
`suffix` kabul etmesinin nedeni budur. **Kendi** girdi bileşenini yazıp aynı görünümü isteyenler için dışa açılmıştır.

## Ne zaman kullanılır

- Uygulama kodunda neredeyse hiç çağırmazsınız: bunun yerine `TextInput`, `NumberInput`, `MoneyInput`… bileşenlerine
  `prefix` / `suffix` verin.
- Yerleşik girdiler gibi görünmesi ve davranması gereken özel bir girdi bileşeni yazarken: öğesini `affix(props, el)` ile sarın.

## Parametreler

- `props`: `prefix`, `suffix` (denetimin önünde ve arkasında, çerçevenin içinde çizilen metin ya da herhangi bir düğüm) ve
  `class` (ek sınıflar, sarmalayıcıya konur) alanlı bir nesne. Tipi `AffixProps`'tur; kendi prop arayüzünüz bunu genişletebilir.
- `el`: denetimin DOM düğümü (genelde `<input>`).

## Dönüş değeri

Ne `prefix` ne `suffix` verilmişse `el`'in kendisi, dokunulmadan. Aksi halde önek, denetim ve sonek sırasıyla duran bir
`<span class="m-affix">`; iki metin parçasında `m-affix-text m-affix-prefix` ve `m-affix-text m-affix-suffix` sınıfları
bulunur. Dönüş değerinin girdi ya da sarmalayıcı olabileceğini unutmayın: ref ve olayları sonuca değil, `affix`'ten önce `el`'e bağlayın.

## Nasıl çalışır

Sarmalayıcı bir kez kurulur. Her metin parçası küçük bir fonksiyondur; bu yüzden `props.prefix` bir getter üzerinden
(March prop'ları gibi bir sinyal) okunuyorsa parça tepkisel olarak görünür ya da kaybolur. Sarmalayıcının hiç olup
olmayacağı ise `affix` çalıştığı anda belirlenir: o anda boş olan ve sonradan dolan bir önek sarmalayıcı oluşturmaz.

## Örnek

```tsx
import { affix, type AffixProps } from "march/ui";

// A tiny custom input that behaves like TextInput regarding prefix / suffix
interface WeightInputProps extends AffixProps { value: number; onInput: (n: number) => void }

export function WeightInput(props: WeightInputProps) {
  const input = <input type="number" value={() => props.value} on:input={(e) => props.onInput(+e.target.value)} />;
  return affix(props, input as Node);
}

// <WeightInput value={$kg} onInput={(n) => ($kg = n)} suffix="kg" />
```

## Sık yapılan hatalar

- Öneki ilk çizimden sonra verip çerçevenin belirmesini beklemek; baştan verin (boş metin "verilmiş" sayılır: boş bir
  metin parçası oluşturur).
- Girdi dışında süs için kullanmak: tek bir denetim ve kısa metni için yapılmıştır, genel yerleşim için değil.
