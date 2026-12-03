`Knob`, kaydırmak yerine çevirdiğiniz değerler için döner bir denetimdir: kazanç, denge, EQ bantları, filtre kesimi, bir sayaç. Artırmak için yukarı (ya da satır sonuna doğru) sürükleyin; `drag="circular"` ile çevresinde sürükleyin. Tekerlek ve tuşlar da çalışır, Shift ince adımlar yapar ve çift tıklama değeri `default`'a sıfırlar.

## Ne zaman kullanılır

- Yuvarlak kadranın tanıdık biçim olduğu ses ve enstrüman benzeri denetimler.
- Kaydırıcının fazla yer kapladığı küçük, yoğun paneller.
- İnsanların tam okuması gereken değer için: yanına bir sayı alanı ekleyin ya da `Slider` kullanın.

## Nasıl çalışır

Her March form denetiminin ortak denetim prop'larını taşır. `bind:value`, bir sinyal ya da `value` ile `onChange` ile kullanın. Aralık `min` ile `max`, `step` birimindedir; `bipolar` yayı merkezden çizer (denge, artı eksi dB); `sweep` yayın açısıdır; `ticks` işaretler çizer; `arc` ve `pointer` görünümü değiştirir. `drag` `"linear"` (yukarı aşağı, okuma yönünde) ya da `"circular"`dır, `sensitivity` sürüklemeyi ölçekler ve `wheel` fare tekerleğini açar. `onCommit`, bir sürükleme ya da tuş basışı bittiğinde tetiklenir; her harekette değil bir kez kaydedebilirsiniz. Rolü kaydırıcıdır; ekran okuyucular için `roleDescription` ile değiştirebileceğiniz bir etiket taşır.

## Prop'lar

Her March form denetiminin ortak denetim prop'larını (`value`, `setValue`, `onChange`, `id`, `name`, `class`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `onBlur`, `onFocus`) paylaşır ve şunları ekler:

- `min`: En küçük değer (varsayılan 0).
- `max`: En büyük değer (varsayılan 100).
- `step`: Değerler arasındaki adım (varsayılan 1); tuşlar bir adım oynatır.
- `default`: Çift tıklamanın (ve Delete'in) döndürdüğü değer (varsayılan: bipolar ise orta, değilse `min`).
- `bipolar`: Yay ortadan büyür (0 ya da aralığın ortası): denge, EQ kazancı, pan.
- `sweep`: `min`'den `max`'a dönüş açısı (varsayılan 270).
- `size`: "sm" (40 px), "md" (56 px, varsayılan), "lg" (80 px) ya da px cinsinden boyut.
- `color`: Yayın ve göstergenin tema rengi.
- `label`: Düğmenin altındaki görünür ad (erişilebilir adı da); düğüm de olabilir.
- `format`: Düğmenin altındaki değerin metni (varsayılan sayı).
- `showValue`: Düğmenin altındaki değer: `false` kaldırır.
- `valueText`: Seslendirilen değer (`aria-valuetext`); varsayılan: metin veriyorsa `format`.
- `ticks`: Düğmenin çevresindeki çentikler: sayı (2+) ya da hiç yok için 0 / false (varsayılan 0).
- `arc`: Değer yayı: `false` gizler (izi de).
- `pointer`: Kapaktaki işaret: "line" (varsayılan), "dot", `false` ya da kendi düğümün.
- `drag`: Sürükleme nasıl çevirir: "linear" (varsayılan: yukarı ya da satır sonuna doğru artırır) ya da "circular" (işaretçiyi çevresinde izler).
- `sensitivity`: Tüm aralık için doğrusal sürükleme pikseli (varsayılan 200); Shift on kat ince sürükler.
- `wheel`: Fare tekerleği üzerindeyken çevirir (varsayılan true); Shift daha ince.
- `motion`: Kapak ve yayın hareketi: açık (varsayılan, yaylı kayma) ya da `false` / "none" (sıçrar). Azaltılmış harekette her zaman sıçrar.
- `roleDescription`: Seslendirilen rol adı (varsayılan "knob").
- `onCommit`: Bir değişiklik bitince (sürükleme bırakılınca, tuş, tekerlek adımı, sıfırlama) `onChange`'den sonra bir kez çağrılır.

## Örnek

```tsx
import { Knob } from "march/ui";

let $gain = 0;
export const Gain = () => <Knob bind:value={$gain} min={-12} max={12} step={0.5} default={0} bipolar label="Gain" />;

let $cutoff = 800;
export const Cutoff = () => (
  <Knob bind:value={$cutoff} min={20} max={20000} label="Cut-off" drag="circular" onCommit={(v) => save(v)} />
);
```

## Sık yapılan hatalar

- Çift tıklamanın `min`'e sıfırlamasını beklemek: `default` değerine sıfırlar.
- Sürüklerken her `onChange`'de kaydetmek: `onCommit` kullanın.
- İnsanların tam sayı okuması gereken yerde kullanmak: değeri gösterin (`showValue`) ya da bir metin alanı sunun.
