`theme`, uygulamanın açık / koyu / sistem tercihidir ve reaktif bir değerdir. Geçerli seçimi (`"system"`, `"light"` ya da
`"dark"`) okumak için `theme()` çağırın; değiştirmek için `theme.set("dark")`. İki ek üyesi olan bir fonksiyondur, düz bir
sinyal nesnesi değildir; sizin için saklanır ve uygulanır.

## Ne zaman kullanılır

- Bir denetim hangi modun seçili olduğunu göstermeli (seçili radyo, "Koyu" etiketi): **theme()** okuyun.
- "system" çözüldükten sonraki gerçek sonuç gerekiyor (grafik paleti seçmek için): `resolvedTheme()`.
- Ayarlamak: `theme.set(mode)` ya da takma adı `setTheme(mode)`.
- Modu abone olmadan bir kez okumak (olay işleyicisinde): `theme.peek()`.
- Hangi renk temasının (Cream, Neon…) etkin olduğu: farklı bir değer olan `colorTheme()`.

## Nasıl çalışır

`theme` üç parçadan oluşur:

- `theme()` modu döndürür ve çevreleyen etkiyi, türetilmiş değeri ya da reaktif prop'u ona **abone eder**; kullanıcı temayı
  değiştirince yeniden çalışır.
- `theme.peek()` aynı değeri abone olmadan döndürür.
- `theme.set(mode)` bir modu `setTheme` ile aynı şekilde kalıcı yapar ve uygular: metni `localStorage["m.theme"]` altında
  saklar, `<html>` üzerinde `data-theme`'i yazar ya da kaldırır, kurulu bir tema dalgasının animasyon yapmasına izin verir.
  Bilinmeyen mod hata fırlatır.

İlk değer modül yüklenirken depolamadan okunur (varsayılan `"system"`); ilk çizim bile ziyaretçinin seçimini bilir.
`"system"` iken öznitelik yazılmaz ve karar CSS'te tarayıcının `prefers-color-scheme`'ine kalır; `theme()` yine `"system"`
der: açık mı koyu mu için `resolvedTheme()` kullanın.

## Dönüş değeri

`theme()` ve `theme.peek()` `"system" | "light" | "dark"` döndürür. `theme.set(mode)` modu döndürür.

## Örnek

```tsx
import { theme, setTheme, type ThemeMode } from "march/ui";

const modes: ThemeMode[] = ["system", "light", "dark"];

export function AppearanceLabel() {
  return <div>
    {/* re-renders only this text when the mode changes */}
    <p>Appearance: <strong>{() => theme()}</strong></p>
    <Button on:click={() => {
      // read once, without subscribing, inside an event handler
      const next = modes[(modes.indexOf(theme.peek()) + 1) % modes.length]!;
      theme.set(next);
    }}>Next mode</Button>
  </div>;
}
```

## Sık yapılan hatalar

- `theme()`'i bileşenin başında bir kez okuyup sonucu JSX'te kullanmak: güncellenmez; bir fonksiyona sarın
  (`{() => theme()}`).
- Sayfanın koyu olup olmadığına `theme() === "dark"` ile karar vermek: `"system"` iken koyu bir cihazda bile yanlıştır.
  `resolvedTheme()` kullanın.
- Atama yapmak (`theme = "dark"`): değişken değildir; `theme.set("dark")` çağırın.
- `theme()`'in renk temasını bilmesini beklemek: o `colorTheme()`'dir.
