`colorTheme()`, şu anda hangi **renk temasının** etkin olduğunu id olarak söyler: `"hadi"`, `"night"`, `"neon"` ya da
kaydettiğiniz bir temanın id'si. Çağırdığınız bir fonksiyondur ve bir sinyal okuduğu için tepkiseldir: JSX ya da efekt
içinde kullanılırsa tema değişince güncellenir. "Hangi görünüm" sorusunu yanıtlar; bu, açık / koyu moddan farklıdır.

## Ne zaman kullanılır

- Geçerli temayı göstermek ya da işaretlemek (ayarlar ekranında etkin kartın yanında bir onay): `colorTheme() === t.id`.
- Temayı değiştirmek için: `setColorTheme(id)` (kalıcı kaydeder ve stil dosyasını gerektiğinde yükler).
- Sunulacak tema listesi için: `colorThemes()`.
- Açık, koyu ya da sistem modu için: `theme()` / `setTheme()`; ayrı bir anahtardır. Bir sayfanın ikisi de vardır: bir renk
  teması ve bir mod.

## Dönüş değeri

Etkin temanın id'si, bir metin. Hiçbir şey seçilmediyse varsayılan tema March'ın varsayılanıdır (`"hadi"`). Seçim
`localStorage`'ta `m.colorTheme` altında hatırlanır ve sonraki ziyarette yeniden uygulanır.

## Nasıl çalışır

March geçerli id'yi bir sinyalde tutar. `setColorTheme(id)` onu kaydeder, gerekirse temanın stil dosyasını yükler (bir kez
`<link>`, `themes/<id>.css` adresinden; çalışma zamanında üretilen temalar için temanın kendi `load()` fonksiyonu) ve
`<html>` üzerine `data-m-theme` değerini ancak **yüklendikten sonra** koyar; yani yarı biçimli bir sayfa görünmez.
Varsayılan temanın stil dosyası yoktur; onu seçmek özniteliği kaldırır. `colorTheme()` *seçilen* id'yi hemen, stil dosyası
yüklenmeden biraz önce yansıtır.

## Örnek

```tsx
import { For } from "march";
import { Button, colorTheme, colorThemes, setColorTheme } from "march/ui";

export const ThemeChoices = () => (
  <div>
    <For each={colorThemes}>
      {($t) => (
        <Button pressed={() => colorTheme() === $t().id} on:click={() => setColorTheme($t().id)}>
          {$t().name}
        </Button>
      )}
    </For>
  </div>
);
```

## Sık yapılan hatalar

- Bir değişkene bir kez okuyup (`const t = colorTheme()`) güncelleme beklemek; JSX ya da efekt içinde çağırın.
- `"system" | "light" | "dark"` döndüren `theme()` ile karıştırmak.
- `setColorTheme`'e kimsenin kaydetmediği bir id vermek: stil dosyası isteği başarısız olur ve bir uyarı yazılır; id yine de saklanır.
