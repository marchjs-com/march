`loadTheme(id)`, bir renk temasının (`neon`, `cream`, `night`…) stil dosyasını yükler ve hazır olduğunda haber verir.
March bir temayı küçük bir CSS dosyası olarak sunar; uygulama yalnız kullandıklarını indirir. `setColorTheme()` ve tema
seçici, geçişten önce bunu çağırır; böylece sayfa yarım biçimli görünerek yanıp sönmez. Bir temayı önceden ısıtmak için
(örneğin imleç bir önizleme kartının üstündeyken) sen de çağırabilirsin.

## Ne zaman kullanılır

- Sayfanın temasını değiştirmek: önce yükleyip sonra geçen `setColorTheme(id)`.
- Bir şeyi o temada çizmeden önce CSS'inin yüklü olduğundan emin olmak (bir `ThemePreview`, `data-m-theme="neon"` ile
  çizilen bir kart): `await loadTheme("neon")`.
- Açık / koyu / sistem kipini seçmek: `setTheme()`; o farklı bir şeydir ve stil dosyası gerektirmez.
- Kendi temanı eklemek: önce `registerThemes([...])` ile `href` (stil dosyası) ya da `load` fonksiyonu (çalışma
  zamanında yapılan tema) ver; `loadTheme` onu kullanır.

## Nasıl çalışır

- Varsayılan tema (`hadi`) temel CSS'in içindedir: hemen `true` ile çözülür.
- DOM yoksa (sunucu) `true` ile çözülür ve hiçbir şey yapmaz.
- Kendi `load()`'u olan kayıtlı tema o fonksiyonla yüklenir; sonucu döner.
- Aksi halde `<head>`'e bir kez `<link rel="stylesheet" data-m-theme-css="id">` ekler. Adres temanın `href`'i ya da
  uygulamanın kökü altında `themes/<id>.css`'tir (bkz. `setThemeBase`; `march build` dosyaları kopyalar; CDN'deki bir
  uygulama onları `<meta name="march-themes">` ile bulur). Stil dosyası kendi kökeninden gelir; katı bir
  `style-src 'self'` politikası sorun olmaz.
  Adres `appUrl()`'dan olduğu gibi geçer (`http://localhost` yedeği yoktur).
- Aynı tema için yeniden çağırmak aynı söz (promise) nesnesini döndürür: dosya iki kez çekilmez. Temanın `href`'i o
  arada değiştiyse (örneğin `registerThemes` ilk çağrıdan sonra bir `href` verdiyse) eskimiş bağlantı değiştirilir ve onu
  bekleyenler yeni yanıtı alır.
- Söz **asla reddedilmez**: dosya yüklendiyse `true`, yüklenemediyse `false` ile çözülür. Yüklenemeyen bağlantı
  kaldırılır; bir sonraki çağrı yeniden dener.
- Sayfanın açılışta kaydettiği bir renk teması, senin `registerThemes`'ın çalışmasından önceyse, kaydolunca kayıtlı
  `href`'inden ya da `load()`'undan yeniden yüklenir.

## Parametreler

- `id` — `"neon"` gibi tema id'si. Yerleşik bir tema ya da kaydettiğin biri olmalı.

## Dönüş değeri

Bir `Promise<boolean>`: tema hazırsa `true`, stil dosyası yüklenemediyse `false`.

## Örnek

```tsx
import { loadTheme, setColorTheme, ThemePreview, Button } from "march/ui";

function NeonOffer() {
  let $ready = false;
  return <div>
    {/* warm the stylesheet while the pointer is over the button, so the preview is instant */}
    <Button on:pointerenter={() => { void loadTheme("neon").then((ok) => { $ready = ok; }); }}
      on:click={() => setColorTheme("neon")}>Try Neon</Button>
    <If when={$ready}><ThemePreview id="neon" /></If>
  </div>;
}
```

## Sık yapılan hatalar

- `false`'ı "bilinmeyen tema" sanmak: dosyanın yüklenemediği anlamına gelir (yanlış yol ya da ağ). Konsol
  uyarısındaki adrese bak.
- `loadTheme` çağırıp sayfanın geçmesini beklemek: yalnızca yükler; uygulamak için `setColorTheme` kullan.
- Özel bir derlemede tema dosyalarını kopyalamayı unutmak: `setThemeBase()`'i dosyaların sunulduğu yere ayarla.
