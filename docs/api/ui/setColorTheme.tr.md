`setColorTheme(id)` uygulamayı başka bir renk temasına geçirir: `hadi`, `cream`, `night`, `neon` ya da `paper` gibi eksiksiz
bir görünüm (yüzeyler, metin, vurgu, köşeler, yazı tipleri). Seçim hatırlanır; ziyaretçi bir sonraki gelişinde aynı temayı
bulur. `ThemePicker`'ın arkasındaki fonksiyondur; kendi seçiciniz, "varsayılana dön" bağlantınız ya da kullanıcı profilinden
gelen tema için kendiniz çağırabilirsiniz.

## Ne zaman kullanılır

- Tüm uygulamanın görünümünü kendi kodunuzdan değiştirmek: **setColorTheme**.
- Hazır menü: `<ThemePicker />`.
- Her temanın içinde çalışan açık / koyu / sistem modu: `setTheme`.
- Yalnız vurgu rengini değiştirmek: `setAccent`.
- Yeni bir temayı seçilebilir yapmak: `registerThemes`, seçmek için sonra `setColorTheme`.

## Nasıl çalışır

Etkin id, `colorTheme()` ile okunan bir sinyalde durur (reaktif: tema adını gösteren etiket güncellenir). Bir çağrı:

1. id mevcut olandan farklıysa `restyleAhead()` çağırır; kurulu bir tema dalgası hazırlanabilsin;
2. sinyali ayarlar; denetimler yeni seçimi hemen gösterir;
3. id'yi düz metin olarak `localStorage`'da `m.colorTheme` altında saklar (depolama engelliyse yok sayılır);
4. uygular: varsayılan tema (`hadi`) için `<html>`'den `data-m-theme`'i kaldırır; diğerleri için **önce stil dosyasını
   yükler** (`themes/<id>.css` ya da kayıtlı girdisinin `href` / `load`'ı) ve dosya geldikten sonra `data-m-theme="<id>"`
   yazar; sayfa hiç yarım temalı yanıp sönmez. Bu arada daha yeni bir çağrı olduysa eskisi bırakılır.

Stil dosyası id başına bir kez yüklenir ve sayfada kalır. Id'nin bilinip bilinmediği denetlenmez: bilinmeyen id saklanır ve
denenir; dosyası yüklenemezse `March: theme "…" could not be loaded` uyarısı yazılır ve görünüm değişmez. Modül yüklenirken
hatırlanan tema aynı yoldan uygulanır.

## Parametreler

- `id` — tema id'si: yerleşiklerden biri (`hadi`, `cream`, `night`, `neon`, `indigo`, `minimal`, `contrast`, `aurora`,
  `noir-gold`, `ember`, `voyage`, `graphite`, `paper`, `mint`, `candy`, `studio`) ya da kaydettiğiniz biri.

## Dönüş değeri

Verdiğiniz id (metin).

## Örnek

```tsx
import { setColorTheme, colorTheme, colorThemes } from "march/ui";

export function ThemeLinks() {
  return <nav aria-label="Themes">
    <For each={() => colorThemes()}>
      {(th) => <Button
        variant="ghost"
        pressed={() => colorTheme() === th().id}
        on:click={() => setColorTheme(th().id)}>
        {th().name}
      </Button>}
    </For>
    <Button variant="link" on:click={() => setColorTheme("hadi")}>Reset to default</Button>
  </nav>;
}
```

## Sık yapılan hatalar

- Çağrıdan hemen sonra özniteliği (`document.documentElement.dataset.mTheme`) okumak: stil dosyası yüklendikten sonra
  yazılır. Seçim için `colorTheme()` okuyun.
- Bilinmeyen id verip hata beklemek: hiçbir şey fırlatılmaz; konsola uyarı yazılır.
- Koyu mod için kullanmak: o `setTheme("dark")`'tır; bir renk temasının hem açık hem koyu tarafı olabilir.
- Tema dosyalarını `themes/` dışında bir yerde (CDN) barındırmak: March'a `setThemeBase` ile söyleyin.
