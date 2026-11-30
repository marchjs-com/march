`draftVars(draft, mode)` bir taslağın tek bir modda ayarladığı CSS özel özelliklerini düz bir nesne olarak döndürür
(`{ "--m-bg": "#f6f7f9", … }`). Böylece onları `setStyle` ile herhangi bir öğeye yazıp stil dosyası olmadan temayı orada
görebilirsin. `ThemeEditor` bunu önizleme kapsamı için, `registerDraft` / `applyDraft` ise sayfa için kullanır.

## Ne zaman kullanılır

- Bir temayı tek bir öğede (kart, cihaz çerçevesi) önizlemek: **draftVars** ve `setStyle(el, vars)`; öğede
  `data-m-theme="<id>"` olsun.
- Tüm uygulama: **applyDraft**.
- Yayınlanacak dosya: `draftCss` ya da `themeCss(draftToTheme(d))`.

## Nasıl çalışır

Stil dosyasını `themeCss(draftToTheme(draft, true))` ile (tüm token'lar) kurar ve değişkenleri kural bloklarından geri
okur: ilk blok açık modu taşır, `"dark"` için son bloğun değerleri onun üzerine yazılır. Sonuçta `--m-…` adları ve
`color-scheme` bulunur. CSS üretmek ve ayrıştırmak biraz iş yaptırır; bu yüzden her işaretçi hareketinde değil, taslağa
bağlı bir etkide hesapla.

## Parametreler

- `draft` — bir `ThemeDraft`.
- `mode` — `"light"` ya da `"dark"`.

## Dönüş değeri

Özel özellik adlarından değerlere `Record<string, string>`.

## Örnek

```ts
import { effect } from "march";
import { setStyle } from "march/core";
import { draftVars } from "march/components/composite/theme-editor";
import type { ThemeDraft } from "march/components/composite/theme-editor";

declare const draft: () => ThemeDraft; // a signal or accessor holding the draft
const frame = document.querySelector<HTMLElement>("#device")!;
effect(() => setStyle(frame, draftVars(draft(), "dark"))); // follows every edit
```

## Sık yapılan hatalar

- Temayı `{}` vererek kaldırmaya çalışmak: önceden yazılmış değişkenler kalır; eski anahtarları `null` yap (editörün yaptığı gibi).
- `data-m-theme`'i unutmak: temanın id'sine bağlı seçiciler ve bileşen kuralları bunu öğede ister.
