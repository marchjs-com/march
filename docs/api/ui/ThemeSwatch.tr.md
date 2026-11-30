`ThemeSwatch`, bir renk temasının minik renk örneğidir: temanın kendi renkleriyle boyanmış dört küçük blok. `ThemePicker`'ın
her satırının önünde görürsünüz; insanlar "Neon" ya da "Cream"i seçmeden önce renklerinden tanır. Tamamen süslemedir.

## Ne zaman kullanılır

- Bir listede, menü satırında, tablo hücresinde ya da etiketin yanında temanın kompakt işareti: **ThemeSwatch**.
- Küçük bir sayfa gibi görünen daha büyük resim (zemin, iki yüzey, metin ve vurgu çubuğu): `ThemePreview`.
- Örnekleri zaten içeren tam seçici: `ThemePicker`.
- Tüm tema yerine tek bir *renk token'ının* örneği: `color`'lı bir `Badge` kullanın.

## Nasıl çalışır

Dört alt `span` (`m-swatch-a` … `m-swatch-d`) taşıyan tek bir `<span class="m-swatch">` çizer. Kök `data-m-theme="<id>"`
taşır; tema CSS'i renk değişkenlerini `<html>`'in yanı sıra bu özniteliğe de bağlar; böylece dört blok, sayfa hangi temayı
kullanırsa kullansın **o** temanın renklerini alır. Satır içi hiçbir şey yazılmaz: renkler stil dosyasından gelir ve onun
yüklenmiş olması gerekir (seçici bir temayı göstermeden önce yükler; kendi kullanımınızda önce `loadTheme(id)` çağırın,
yoksa örnek sayfanın renklerini gösterir).

`mode` açık ya da koyu tarafı zorlar: kök `data-theme="light"` / `"dark"` alır, yoksa sayfayı izler. Öğe `aria-hidden`'dır,
ekran okuyucu atlar; temanın adını yanına metin olarak koyun.

## Prop'lar

- `id` — çizilecek tema id'si (`"neon"`, `"cream"` ya da kaydettiğiniz). Zorunlu. Reaktif değil: farklı bir `id` için örneği
  yeniden çizdirin (örneğin bir `<For>` satırının içinde).
- `mode` — `"light"`, `"dark"` ya da sayfayı izlemek için `null` / `undefined` (varsayılan). Sinyal ya da fonksiyon kabul
  eder.
- `class` — köke eklenen sınıflar (blokların boyutu ve şekli `.m-swatch` ile gelir).

## Örnek

```tsx
import { ThemeSwatch, colorThemes, colorTheme, setColorTheme, loadTheme } from "march/ui";

export function ThemeLegend() {
  return <ul class="theme-legend">
    <For each={() => colorThemes()}>
      {(th) => {
        // make sure the stylesheet is in, otherwise the swatch would show the page's colours
        void loadTheme(th().id);
        return <li>
          <ThemeSwatch id={th().id} mode="dark" />
          <button on:click={() => setColorTheme(th().id)}>{th().name}</button>
          {() => (colorTheme() === th().id ? " (active)" : "")}
        </li>;
      }}
    </For>
  </ul>;
}
```

## Erişilebilirlik ve klavye

Odaklanamaz ve yardımcı teknolojilerden gizlenir. Bir temayı adlandırmak için yalnızca ona güvenmeyin: adı yanında metin
olarak gösterin.

## Sık yapılan hatalar

- Stil dosyası yüklenmemiş bir tema için örnek beklemek: sayfanın renkleriyle boyanır.
- `id`'yi değiştirip aynı öğenin güncellenmesini beklemek: `id`, örnek kurulurken okunur.
- Düğme gibi kullanmak: etkileşimli değildir; bir düğmeye sarın ya da `ThemePicker` kullanın.
