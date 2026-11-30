`registerThemes`, `ThemePicker`, `ThemeMenu` ve kendi tema listelerinizin sunduğu renk temaları listesine tema ekler. Renk
teması; renklerin, köşelerin ve yazı tiplerinin adlandırılmış bir takımıdır (HADİ, Cream, Night, Neon, …) ve bir stil
dosyası onu `<html data-m-theme="id">` altında uygular. March on altı tema ile gelir; bir uygulama, bir marka ya da tema
düzenleyici yenisini bu fonksiyonla ekler.

## Ne zaman kullanılır

- Markanızın kendi teması var (`themeCss()` ya da ThemeEditor ile yapılıp stil dosyası olarak kaydedilmiş): yerleşiklerin
  yanında seçicide görünsün diye kaydedin.
- Kullanıcının çalışma anında oluşturduğu tema: `href` yerine `load`'lu bir girdi kaydedin.
- Hangi temanın etkin olduğunu seçmek: o iş `setColorTheme(id)`'dir. Kaydetmek temayı yalnızca *kullanılabilir* yapar.
- Açık / koyu / sistem ayrı bir eksendir: `setTheme`.

## Nasıl çalışır

Her girdi bir `ThemeInfo`'dur: `id` (`data-m-theme`'e yazılan ve seçim olarak saklanan değer), `name` (seçicide gösterilir;
`t` ile aranır, bir dil paketi çevirebilir), isteğe bağlı `description` ve şunlardan biri:

- `href` — stil dosyasının uygulama köküne göre adresi. Verilmezse March tema tabanının altında `themes/<id>.css`
  kullanır (bkz. `setThemeBase`).
- `load` — tema hazır olunca `true` döndüren (ya da `true`'ya çözülen söz döndüren) fonksiyon. Çalışma anında yapılan
  temalar içindir: fonksiyon dosya yüklemek yerine temayı kendisi uygular.

`registerThemes(list)` aynı `id`'ye sahip girdileri değiştirir, kalanları ekler; yani bir girdiyi güncellemek için
güncel haliyle yeniden çağırmak yeter. Kayıt bir sinyaldir: ekranda olan bir seçici hemen güncellenir. Kayıt sırasında
hiçbir şey yüklenmez; stil dosyası o tema ilk seçildiğinde getirilir (`setColorTheme` onu bekler, sonra geçer; yarım
temalı bir görüntü yanıp sönmez).

## Parametreler

- `list` — `readonly ThemeInfo[]`. Yerleşik `id`'ler (`hadi`, `cream`, `night`, …) adını, açıklamasını ya da `href`'ini
  değiştirmek için yeniden kaydedilebilir.

Bir şey döndürmez.

## Örnek

```tsx
import { registerThemes, ThemePicker } from "march/ui";

// a brand theme: its stylesheet is copied to /themes/acme.css by the build
registerThemes([
  { id: "acme", name: "Acme", description: "Blue and warm grey", href: "themes/acme.css" },
]);

export const Header = () => <header><ThemePicker /></header>;
```

## Sık yapılan hatalar

- Tema kaydedip stil dosyasını hiç sağlamamak: seçildiğinde `theme "acme" could not be loaded` uyarısı yazılır ve görünüm
  değişmez.
- Ana sayfada doğru olan ama iç içe bir rotada yanlış kalan yol kullanmak: `href` mevcut adresten değil, uygulama
  kökünden çözülür.
- Kaydın temaya geçireceğini sanmak: yalnızca seçilebilir yapar.
- Her çizimde yeniden kaydetmek: zararsızdır (aynı `id`'ler değiştirilir) ama gereksizdir; başlangıçta bir kez yapın.
- Geç kaydedip ziyaretçinin hatırlanan seçiminin kaybolmasını beklemek: kaybolmaz. Daha önce seçilen tema `march/ui`
  yüklenir yüklenmez uygulanır; sonra `registerThemes` çağrın ona bir `href` ya da `load()` verince oradan yeniden
  yüklenir. Yine de ilk boyama doğru olsun diye başlangıçta kaydet.
