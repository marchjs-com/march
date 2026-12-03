`captionPrefs(key?)`, izleyicinin kayıtlı altyazı ayarlarını (yazı tipi, boyut, metin rengi, kutu rengi, kutu saydamlığı, kenar ve konum) bir `CaptionPrefs` sinyali olarak döndürür. Her saklama anahtarı için tek bir sinyal vardır; aynı anahtarı kullanan her `CaptionOverlay`, `CaptionSettings` paneli ve `VideoPlayer` aynı görünümü gösterir ve birlikte değişir.

## Ne zaman kullanılır

- Kendi altyazı yüzeyinizi (şarkı sözü ekranı, bir tuval üstündeki altyazı satırı) kurup izleyicinin seçimine uymak istediğinizde.
- `CaptionSettings` ile aynı değeri düzenleyen kendi ayar denetiminizi kurarken.
- Kayıtlı görünüme dokunmaması gereken bir önizleme için: `false` verin.

## Parametreler

- `key`: saklama anahtarı, varsayılan `"m-captions"`. Anahtarı paylaşan bileşenler değeri paylaşır. `false`, kaydedilmeyen ve paylaşılmayan yeni bir sinyal verir.

## Dönüş değeri

Bir `Signal<CaptionPrefs>`: okumak için çağırın, yazmak için `.set(sonraki)`. Yazmak kalıcı depolama yöneticisiyle kaydeder; seçim bir sonraki ziyarette de durur.

## Nasıl çalışır

Bir anahtar için ilk çağrı, `CAPTION_DEFAULTS` ile başlayan kalıcı bir sinyal oluşturur ve bir haritada tutar; sonraki çağrılar aynı sinyali döndürür. Kayıtlı değer eski ya da elle düzenlenmiş olabilir; kullanmadan önce `cleanPrefs()`'ten geçirin, CSS değişkenlerine çevirmek için `captionVars()` kullanın.

## Örnek

```tsx
import { captionPrefs, captionVars, cleanPrefs } from "march/player";

const prefs = captionPrefs(); // shared with every CaptionOverlay / CaptionSettings on "m-captions"

// make the text larger, keeping the rest
const larger = () => prefs.set({ ...prefs(), size: Math.min(2.5, prefs().size + 0.25) });

// apply the look to my own caption line
export const Line = (p: { text: string }) => (
  <p style={() => captionVars(cleanPrefs(prefs()))}>{p.text}</p>
);
```

## Sık yapılan hatalar

- İki ayrı anahtar kullanıp paneli yok sayan bir kaplama görmek: ikisi de aynı `storageKey`'i kullanmalı.
- Kısmi nesne yazmak: `set({ size: 1.5 })` diğer alanları siler. Önce mevcut değeri yayın.
