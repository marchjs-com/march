`setThemeBase(url)`, March'a yerleşik renk teması stil dosyalarının nerede barındırıldığını söyler. Her renk teması
(`cream`, `night`, `neon`, …) yalnızca biri seçildiğinde indirilen küçük bir CSS dosyasıdır. March varsayılan olarak
uygulama kökünün altında `themes/<id>.css` arar; dosyalar başka yerdeyse (CDN ya da ortak varlık klasörü) bunu çağırın.

## Ne zaman kullanılır

- Uygulamanız bir alt yola dağıtılıyor ya da statik dosyalarını başka bir sunucudan veriyor: March'ı doğru klasöre yöneltin.
- `march build` ile derliyorsanız genelde gerekmez. Derleme tema dosyalarını `themes/` içine kopyalar ve bir
  `<meta name="march-themes">` etiketi yazar; CDN'den sunulan uygulama dosyaları o etiketle kendiliğinden bulur.
- Tek bir özel tema başka yerde: o temaya `registerThemes` içinde bir `href` verin; taban yerleşik dosyalar içindir.

## Nasıl çalışır

Fonksiyon taban adresi bir modül değişkeninde saklar ve `/` ile bitmesini sağlar (`"/assets/themes"` ile
`"/assets/themes/"` aynıdır). Bir tema stil dosyasına ihtiyaç duyunca adres şu sırayla kurulur:

1. varsa girdinin `registerThemes`'taki kendi `href`'i;
2. yoksa `<taban><id>.css`; taban `setThemeBase`'in ayarladığı değerdir, o yoksa `<meta name="march-themes">`'in `content`'i,
   o da yoksa `"themes/"`.

Sonuç uygulamanın köküne göre çözülür (her rotada çalışır, geçerli sayfa adresine göre değildir). Stil dosyası bir kez
`<link rel="stylesheet" data-m-theme-css="<id>">` olarak eklenir; bu yüzden uygulamanın CSP'sinde `style-src` o sunucuya
izin vermelidir (dosyalar kendi origin'inizden sunuluyorsa `'self'` yeter).

Önceden yüklenmiş hiçbir şeyi değiştirmez: tabanı tema ilk uygulanmadan **önce**, tercihen başlangıçta ayarlayın. Son
ziyaretten hatırlanan tema `march/ui` yüklenir yüklenmez, o ana dek bilinen tabanla uygulanır; bu yüzden varsayılan dışı bir
konum için geç bir `setThemeBase` çağrısı yerine `<meta name="march-themes">` etiketini tercih edin.

## Parametreler

- `url` — `<id>.css` dosyalarını taşıyan klasör; mutlak (`https://cdn.example.com/themes/`) ya da uygulama köküne göre
  (`"assets/themes/"`). Eksik sondaki `/` eklenir.

Bir şey döndürmez.

## Örnek

```ts
import { setThemeBase } from "march/ui";

// the theme stylesheets live on a static host, not under the app's own /themes/
setThemeBase("https://static.example.com/march/themes/");
```

```html
<!-- or, with no code: the folder in the page head (written by `march build`) -->
<meta name="march-themes" content="https://static.example.com/march/themes/">
```

## Sık yapılan hatalar

- İlk tema seçildikten sonra çağırmak: o stil dosyası eski yerden zaten istenmiştir.
- Dosyaları olmayan bir klasöre yöneltmek: tema seçilince konsolda `could not be loaded` yazılır ve görünüm değişmez.
- CSP'yi unutmak: engellenen stil dosyası eksik dosya gibi görünür.
- Tema eklemek için kullanmak: o `registerThemes`'tır.
