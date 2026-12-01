`langBase()` etkin dilin kodunu her adresin başına koyar: `/en/kullanicilar/7`, `/ar/kullanicilar/7`. Onu
`createRouter`'a taban (base) olarak verirsin. Rotaların, `path()` ve bağlantılar kodu hiç görmez: `/kullanicilar/:id`
yine eşleşir, `<Link href="/kullanicilar/7">` ise `/en/kullanicilar/7` adresine gider. Paylaşılan bir bağlantı,
paylaşıldığı dilde açılır ve her dilin kendi adresi olur.

## Ne zaman kullanılır

- Adresleri dili söylemesi gereken çok dilli bir uygulama ya da site (paylaşılabilir bağlantılar, dil başına bir adres).
- Tek dilli bir uygulama ya da önizleme yönlendiricisi (`memoryHistory`) için değil: onlar `base`'i olduğu gibi tutar.

## Nasıl çalışır

Bu ziyaretin dili belli olduktan sonra, `createRouter`'dan hemen önce çağır.

- **Başka bir kod:** başka bir kodla başlayan adres (uygulama İngilizceyken `/de/…`) dili `set` ile değiştirir.
- **Kodsuz adres:** eski bir bağlantı ya da yer imi etkin kodu yerinde alır, geçmişe kayıt eklenmez.
- **Başka yerden dil değişimi:** LanguagePicker ya da `setLocale()` ile yapılan değişim adresi yerinde yeniden yazar; aynı sayfa yeni dilde görünür.
- **404 devri:** statik bir sunucunun devri (`?m-path=/en/…`), yönlendirici adresi okumadan önce açılır.

```tsx
import { locale, setLocale } from "march";
import { startLocale } from "march/i18n";
import { createRouter } from "march/router";
import { langBase } from "march/router/lang";

const codes = ["tr", "en", "ar"];
// adresin başladığı kod, hatırlanan dilin önüne geçer
await startLocale({ available: codes, requested: location.pathname.split("/")[1] });
createRouter({ routes, base: langBase({ codes, get: locale, set: (c) => void setLocale(c) }) });
```

Kendi girişi vardır (`march/router/lang`): onu kullanmayan bir uygulama yönlendiricisinde hiçbir şey ödemez.
