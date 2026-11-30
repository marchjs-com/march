`resolvedTheme()` "sayfa şu an açık mı koyu mu?" sorusuna tam olarak `"light"` ya da `"dark"` ile yanıt verir. Kaydedilmiş
tema tercihi (`theme()`) üç değer alır ve biri `"system"`'dir, yani "işletim sistemini izle". `resolvedTheme` bunu gerçek
yanıta çevirir.

## Ne zaman kullanılır

- Bir bileşen CSS'in yapamadığı bir şeyi seçmek zorunda (grafik kütüphanesinin paleti, harita stili, canvas rengi, görsel
  varyantı): `resolvedTheme()` okuyun.
- Kullanıcının *seçimini* bilmek istiyorsanız (hangi düğmenin seçili göründüğü için): `theme()` okuyun; o `"system"`'i
  olduğu gibi döndürür.
- Renklerle stillemek: kodda dallanmayın, CSS'te tema token'larını kullanın (`var(--m-bg)` …); onlar zaten kipi izler.

## Nasıl çalışır

Tercih sinyali `theme()`'i okur. Değer `"light"` ya da `"dark"` ise onu döndürür. `"system"` ise tarayıcıya çağrı anında
bir kez `matchMedia("(prefers-color-scheme: dark)")` sorar ve `"dark"` ya da `"light"` döndürür (`matchMedia`'nın olmadığı
yerde, örneğin sunucuda, `"light"`).

Tercih sinyalini okuduğu için bir etki, türetilmiş değer ya da reaktif prop içinde çağırdığınızda kullanıcı `setTheme`,
`ThemeToggle` ya da `ThemePicker` ile temayı değiştirince **yeniden çalışır**. Tercih `"system"` iken işletim sistemi açık
ile koyu arasında geçtiğinde yeniden **çalışmaz**: medya sorgusunun sonucu izlenmez. Buna ihtiyacınız varsa medya sorgusunu
kendiniz dinleyip bir sinyalin `set`'ini çağırın.

## Dönüş değeri

`"light" | "dark"`.

## Örnek

```tsx
import { resolvedTheme } from "march/ui";

// the palette of a chart library that takes colours as plain strings
function Revenue(props: { data: number[] }) {
  const palette = () => (resolvedTheme() === "dark"
    ? { line: "#7aa2ff", grid: "#2a2f3a" }
    : { line: "#2457d6", grid: "#e6e8ee" });
  // the prop is a function: it is read again whenever the theme changes
  return <LineChart data={props.data} lineColor={() => palette().line} gridColor={() => palette().grid} />;
}
```

## Sık yapılan hatalar

- Modül düzeyinde bir kez çağırmak (`const mode = resolvedTheme()`): değer donar; okunduğu yerde çağırın.
- "Sistem" düğmesinin seçili olup olmadığına karar vermek için kullanmak: hiçbir zaman `"system"` döndürmez.
- İşletim sistemi değişince canlı güncelleme beklemek: yukarıya bakın, izlenmez.
- Bunun yerine `document.documentElement.dataset.theme` okumak: tercih `"system"` iken bu öznitelik yoktur.
