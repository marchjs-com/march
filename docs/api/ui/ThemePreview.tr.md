`ThemePreview`, bir renk temasını küçük bir sayfa gibi çizen minik bir resimdir: temanın zemini, iki yükseltilmiş yüzey, bir
vurgu çubuğu ve temanın metin renginde "Aa" harfleri. Seçicinin galeri görünümündeki tema kartlarının resmidir ve insanların
bir temaya geçmeden önce onu değerlendirmesini sağlar.

## Ne zaman kullanılır

- Tema galerisi ya da tema başına kart (ayarlar sayfası, karşılama adımı, tema düzenleyici): **ThemePreview**.
- Menü satırının yanında çok küçük renk noktası ya da şerit: `ThemeSwatch`.
- Uygulamanın canlı halini bir temada göstermek: gerçek temayı `setColorTheme` ile değiştirin; önizleme yalnızca bir resimdir.
- Hazır galeri: her karta bir ThemePreview ve temanın adını koyan `themeList("cards")`.

## Nasıl çalışır

Üç çocuklu bir `<span class="m-swatch m-theme-preview">` çizer: "Aa" metni ve iki çubuk. Kök `data-m-theme="<id>"` taşır ve
temanın CSS'i değişkenlerini bu özniteliğe bağlar; renkler (sayfa, yüzeyler, vurgu, metin, köşe yarıçapı) sayfada hangi
tema etkin olursa olsun **adını verdiğiniz temanın** renkleridir. Satır içi stil kullanılmaz; her şey stil dosyasından gelir,
bu yüzden temanın CSS'inin yüklü olması gerekir (galeri yükler; kendi kartlarınızda `loadTheme(id)` çağırın).

`mode`, kökte `data-theme` yazarak temanın açık ya da koyu tarafını seçer; sayfayı izlemek için boş bırakın. Veri öznitelikleri
sade (reaktif değil) olduğundan, tema değiştirmesi gereken önizleme yeni bir `id` ile yeniden çizilir. Öğe `aria-hidden`'dır:
bir resimdir; temanın adı yanında metin olarak gösterilmelidir.

## Prop'lar

- `id` — çizilecek tema id'si (zorunlu).
- `mode` — `"light"`, `"dark"` ya da sayfanın kendi modu için `null` / `undefined`. Değer, sinyal ya da fonksiyon.
- `class` — köke eklenen sınıflar, örneğin boyutunu ayarlamak için (`.m-theme-preview`'in varsayılanı vardır).

## Örnek

```tsx
import { ThemePreview, colorThemes, setColorTheme, loadTheme } from "march/ui";

export function ThemeGallery() {
  return <ul class="gallery" role="list">
    <For each={() => colorThemes()}>
      {(th) => {
        void loadTheme(th().id);
        return <li>
          <button class="gallery-card" on:click={() => setColorTheme(th().id)}>
            <ThemePreview id={th().id} />
            <span>{th().name}</span>
          </button>
        </li>;
      }}
    </For>
  </ul>;
}
```

## Erişilebilirlik ve klavye

Odaklanamaz, yardımcı teknolojilerden gizlidir. Etkileşimli öğe, onu sardığınız düğme ya da bağlantıdır; erişilebilir adı o
öğenin metni (tema adı) olur.

## Sık yapılan hatalar

- Metin adı olmayan bir düğmeye sarmak: resim gizli olduğundan düğmenin erişilebilir adı olmaz.
- Temanın CSS'ini yüklemeyi unutmak: önizleme sayfanın kendi renklerini gösterir.
- Uygulamanızın bir temadaki canlı görünümü için kullanmak: yalnızca örnek gösterir.
