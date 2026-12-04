`accessibilityIcon`, AccessibilityPanel düğmesinin gösterdiği erişilebilirlik işaretidir (daire içinde kollarını açmış
bir figür), bir March ikon tanımı olarak. Erişilebilirlik ayarlarına kendin bağlantı verdiğin her yerde kullan; giriş
noktası her yerde aynı görünsün.

## Ne zaman kullanılır

- Paneli açan kendi düğmen ya da menü öğen: `<IconButton icon={accessibilityIcon} label="Accessibility" />`.
- İşareti taşıması gereken kendi tetikleyicili panel: `trigger={<Button icon={accessibilityIcon}>…</Button>}`.

## Nasıl çalışır

24 × 24 ızgarada bir daire ve birkaç çizgiden `defineIcon` ile yapılmıştır; her March ikonu gibi geçerli metin rengini,
içinde durduğu denetimin ikon boyutunu ve `aria-hidden`'ı alır. Ekran okuyucu için kendi anlamı yoktur: onu taşıyan
denetime ad ver.

## Değer

`IconDef` ("accessibility" ikonu).

## Örnek

```tsx
import { accessibilityIcon, openAccessibilityPanel } from "march/managers/accessibility/ui";
import { IconButton } from "march/ui";
import { t } from "march/i18n";

<IconButton icon={accessibilityIcon} label={t`Accessibility settings`} on:click={() => openAccessibilityPanel()} />
```

## Sık yapılan hatalar

- Onu ad verilmemiş düz bir öğenin tek içeriği olarak kullanmak: düğmeye bir `label` ver.
