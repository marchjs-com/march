`sx(obj)`, tasarım belirteci (token) kısayollarından oluşan küçük bir nesneyi CSS sınıf adları dizesine çevirir:
`sx({ p: 2, gap: 1, cols: 3 })` `"m-p-2 m-gap-1 m-cols-3"` döndürür. Sınıflar March'ın stil dosyasında hazır durur; CSS
yazmadan ve satır içi stil kullanmadan (katı bir Content-Security-Policy bunları engellerdi) boşluk, ızgara, flex, metin ve
görünürlük yardımcılarını alırsın. JSX'te nesneyi `sx` prop'una yazarsın ve bunu derleyici yapar; fonksiyonun kendisi kodda
sınıf dizesi kurmak içindir.

## Ne zaman kullanılır

- Şablonda hızlı bir yerleşim ayarı: `<div sx={{ p: 3, gap: 2, flex: "col" }}>`.
- Sınıf dizesini elle kurmak: `el.className = sx({ w: "full", text: "center" })`.
- Derleme zamanında değer denetimi: bilinmeyen anahtar ve aralık dışı değer, geçerlilerin listesiyle hata verir.
- Bir bileşenin kendi görünümü, temalar ya da bu ölçeklerin ötesindeki her şey için CSS sınıfı yaz.
- Belirteç listelerinde olmayan renk ve boyutlar için tema değişkenleri olan bir stil dosyası.

## Nasıl çalışır

`sx`, nesnenin her anahtarını okur, `SX` ölçek tablosunda arar, değeri denetler ve `m-<anahtar>-<değer>` üretir:

- **Sayısal ölçekler** bir aralıkta tam sayı alır: `p`, `px`, `py`, `pt`, `pb`, `m`, `mx`, `my`, `mt`, `mb`, `gap`
  (0–8), `cols`, `span` (1–12), `radius` (0–4), `shadow` (0–3). Boşluk sayıları pikselle değil temanın `--m-space-N`
  belirteçleriyle eşleşir.
- **Sözcük ölçekleri** kendi sözcüklerinden birini alır: `w` (`auto`, `full`, `sm`, `md`, `lg`, `xl`), `text`, `color`,
  `flex`, `grid`, `hide` (`sm`, `md`, `lg`), `display`. `true` ilk sözcük demektir (`flex: true` `m-flex-row` olur).
- **Liste** bir anahtardan birden çok sınıf verir: `text: ["sm", "center"]` `m-text-sm m-text-center` olur.
- `false`, `null` ve `undefined` atlanır; `sx({ p: $tight && 1 })` çalışır.
- Bilinmeyen anahtar ya da aralık dışı değer **hata fırlatır** (`March: unknown sx key "px4"`). JSX'te sabit nesneyle
  derleyici bunu derleme zamanında denetler ve son sınıf adlarını şablona yazar; tarayıcı kod çalıştırmaz. Bu yardımcı
  sınıflar `!important`'tır; bileşenin kendi stillerine üstün gelir.

## Parametreler

- `obj` (`Sx | Record<string, unknown> | null | undefined`): belirteç nesnesi. `null` / `undefined` boş dize verir.

## Dönüş değeri

`string`: boşlukla ayrılmış sınıf adları.

## Örnek

```tsx
import { sx } from "march";

// in JSX the same object is a prop (the compiler resolves it)
function Card(props: { children?: unknown }) {
  return <section sx={{ p: 3, gap: 2, flex: "col", radius: 2, shadow: 1 }}>{props.children}</section>;
}

// in code: build a class string
sx({ p: 2, text: ["lg", "center"] });         // "m-p-2 m-text-lg m-text-center"
sx({ hide: "sm", display: false });            // "m-hide-sm"

// values outside the scale throw
// sx({ p: 9 });   // March: sx p=9 is out of range (0–8).
```

## Sık yapılan hatalar

- CSS birimi yazmak (`p: "8px"`): değerler ölçek basamaklarıdır (`p: 2`), uzunluk değil.
- Dinamik, keyfi değerler için kullanmak (sunucudan gelen renk): yalnızca listelenen belirteçler vardır; `style` üzerinde
  CSS değişkeni kullan.
- Sonraki `sx`'in sıraya göre öncekini ezmesini beklemek: her anahtar ayrı sınıftır; bir anahtarı bir kez ver.
- Fonksiyona sinyal vermek: düz nesne bekler. JSX'te `sx={obj}` sinyalleri senin için (`sxValue` ile) işler.
