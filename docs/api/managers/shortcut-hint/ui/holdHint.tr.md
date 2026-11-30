`holdHint()`, Alt'ı basılı tutma hilesini öğreten cümleyi döndürür: "Hold Alt to see shortcuts on the page." Metin
çevrilir, uygulama diline uyar. Alt bilgiye, yardım sayfasına ya da boş duruma `ShortcutHints`'in yanına koy; insanlar bir
tuşu basılı tutmanın tüm kısayolları gösterdiğini öğrensin.

## Ne zaman kullanılır

- Alt bilgide, klavye kısayolları sayfasında ya da yardım diyaloğunda kısa bir ipucu satırı.
- Tutma tuşunu `configureShortcutHints({ holdKey: "Control" })` ile değiştirdiysen: ipucu doğru kalsın diye aynı tuş
  adını ver.

## Nasıl çalışır

`t("Hold {0} to see shortcuts on the page.", { 0: key })` ile bir metin döndürür: İngilizce cümle, ya da uygulama dili
Türkçeyse Türkçe olanı (katalog bu modülce kaydedilir). Yöneticinin yapılandırmasını okumaz: `holdKey`'ini bilmez, adı
sen verirsin. Çağrı anında düz bir metin döndürür; JSX içinde dil değişince yeniden çevrilsin diye bir işlevle sar
(`{() => holdHint()}`).

## Parametreler

- `key` — gösterilecek tuş adı, varsayılan `"Alt"`. `holdKey`'e verdiğin adın aynısını kullan (`"Alt"`, `"Control"`,
  `"Shift"`, `"Meta"`).

## Dönüş değeri

Bir `string`.

## Örnek

```tsx
import { holdHint } from "march/managers/shortcut-hint/ui";

function Footer() {
  return (
    <footer class="m-muted">
      {/* A function, so the sentence follows language changes */}
      <small>{() => holdHint()}</small>
    </footer>
  );
}
```

## Sık yapılan hatalar

- Tutma kapalıyken (`holdKey: null`) ipucunu göstermek: cümle yanlış olur; çıkar.
- Modül yüklenirken bir kez çağırıp metni saklamak: dil sonradan değişebilir.
