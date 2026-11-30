`dir`, etkin dilin hangi yönde yazıldığını söyler: `"ltr"` (soldan sağa: İngilizce, Türkçe, Almanca) ya da `"rtl"`
(sağdan sola: Arapça, İbranice, Farsça, Urduca…). `locale` sinyalini izleyen türetilmiş bir değerdir; yani `setLocale()`
dili değiştirdiği anda o da değişir. March yönü zaten `<html dir>` özniteliğine kendisi yazar; yönü kendin okumak
gerektiğinde `dir`'i kullanırsın (iframe, canvas, grafik, `document.body`'ye eklenen açılır pencere gibi yerlerde).

## Ne zaman kullanılır

- `<html>` akışının dışında yaşayan bir elemente ya da yerleşimini JavaScript ile hesapladığın bir kaba (kendi yaptığın
  kaydırıcı, piksel piksel kayan karusel) `dir` vermek için.
- Bir okun ya da kayma animasyonunun hangi yöne bakacağını seçmek için.
- Sıradan yerleşim için çoğu zaman hiçbir şey gerekmez: mantıksal CSS özelliklerini (`margin-inline-start`,
  `inset-inline-end`) kullan, tarayıcı bunları `<html dir>`'e göre kendisi çevirir.
- Dilin kendisini değiştirmek için `setLocale()` kullanılır; `dir` yalnızca okunur.

## Nasıl çalışır

`dir` bir fonksiyondur (`dir()`), `locale()` üzerinde türetilmiş bir değerdir. Yerel adının `-`'den önceki kısmını alır
(`"ar-EG"` → `"ar"`) ve sabit bir sağdan sola dil listesiyle karşılaştırır: `ar`, `he`, `fa`, `ur`, `ps`, `yi`, `dv`,
`ku`, `sd`, `ug`. Listede olmayan her şey `"ltr"` döner. Reaktif olduğu için JSX, `computed` ya da `effect` içinde
okunursa dil değişince o kod yeniden çalışır. `setLocale()` ayrıca güncel değeri `<html dir>`'e (dili de `<html lang>`'e)
yazar; böylece sayfa senin kodun olmadan da döner.

## Dönüş değeri

`"ltr" | "rtl"`. Parametresi yoktur. Reaktif kapsam dışında güncel değeri bir kez döndürür.

## Örnek

```tsx
import { dir, setLocale } from "march/i18n";

function Carousel(props: { children: unknown }) {
  // `dir()` is read in a getter, so the attribute follows the language
  return (
    <div dir={dir()} class="carousel">
      <button on:click={() => setLocale("ar")}>Arabic</button>
      <span>{dir() === "rtl" ? "←" : "→"}</span>
      {props.children}
    </div>
  );
}
```

## Sık yapılan hatalar

- `dir`'i çağırmadan okumak: `dir === "rtl"` hep yanlıştır, çünkü `dir` bir fonksiyondur. `dir()` yaz.
- Yerleşimde `"ltr"`'yi sabit yazmak: sayfa dil değişimini yok sayar. Mantıksal CSS özelliklerini tercih et.
- Listede olmayan bir dilin sağdan sola sayılmasını beklemek; liste sabittir.
