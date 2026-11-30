`colorThemes()`, uygulamanın sunabileceği renk temalarının listesini `ThemeInfo` nesnelerinden oluşan bir dizi olarak döndürür
(`id`, `name`, isteğe bağlı `description`, `href`, `load`). Yerleşik temalar baştan listededir; `registerThemes()` kendi
temalarınızı ekler. Tepkiseldir; yani JSX içinde çağıran bir seçici, temalar sonradan kaydedilince güncellenir.
`ThemePicker` bunun üzerine kuruludur.

## Ne zaman kullanılır

- Kendi tema seçicinizi yapıyorsanız (ayarlar sayfası, komut paleti girdisi): `colorThemes()` üzerinde döngü kurun.
- Hazır denetimi istiyorsanız: `ThemePicker` kullanın.
- Bir temanın var olup olmadığına bakmak için: `colorThemes().some((t) => t.id === "night")`.
- Tema eklemek için: `registerThemes([...])`; sonra bu listede görünür.

## Dönüş değeri

`ThemeInfo` değerlerinden oluşan salt okunur bir dizi:

- `id`: `setColorTheme(id)` ile kullanılan ve `data-m-theme`'e yazılan tanımlayıcı.
- `name`: gösterilecek etiket.
- `description`: bir kart için isteğe bağlı kısa metin.
- `href`: isteğe bağlı stil dosyası adresi, uygulama köküne göre; varsayılan `themes/<id>.css` (bkz. `setThemeBase`).
- `load`: çalışma zamanında üretilen temalar (tema editörü) için isteğe bağlı fonksiyon: stil dosyası yüklemek yerine temayı
  kendisi uygular ve hazır olunca `true` döndürür.

## Nasıl çalışır

Liste bir sinyalde saklanır; bu yüzden `colorThemes()`'i bir efekt ya da erişimci içinde çağırmak sizi abone eder. Dizi bir
anlık görüntüdür: `registerThemes` aynı `id`'li kayıtları değiştirir, yenileri sona ekler ve yeni bir dizi üretir. Aldığınızı değiştirmeyin.

## Örnek

```tsx
import { For } from "march";
import { Button, colorTheme, colorThemes, registerThemes, setColorTheme } from "march/ui";

// Add a custom theme once at start-up (its CSS file lives at themes/ocean.css)
registerThemes([{ id: "ocean", name: "Ocean", description: "Cool blues" }]);

export const ThemeGrid = () => (
  <div>
    <For each={colorThemes}>
      {($info) => (
        <Button pressed={() => colorTheme() === $info().id} on:click={() => setColorTheme($info().id)}>
          {$info().name}
        </Button>
      )}
    </For>
  </div>
);
```

## Sık yapılan hatalar

- JSX ya da efekt dışında bir kez okuyup sonraki `registerThemes` çağrılarının görünmesini beklemek.
- Bir temayı, CSS dosyasını `href` adresinde erişilebilir kılmadan kaydetmek: seçilince yüklenemez ve uyarı yazar.
- `colorTheme()` (etkin id) ya da `theme()` (açık / koyu) ile karıştırmak.
