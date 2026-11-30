`shapesFor(variant, kind)`, bir onay kutusu ya da radyo grubu için tek bir soruyu yanıtlar: "bu `variant` ile hangi `shape`
değerleri gerçekten farklı görünür?". Seçim denetimleri (`Checkbox`, `CheckboxGroup`, `RadioGroup`) `variant`, `size` ve
`shape` alır, ama her birleşim bir şey değiştirmez; bu yardımcı görünür etkisi olan şekilleri listeler ki bir ayar paneli
yalnız onları sunabilsin.

## Ne zaman kullanılır

- Seçim denetimlerinin görünümü için bir seçici yapıyorsunuz (playground, tema düzenleyici, "stilini seç" sayfası) ve hiçbir
  şey yapmayacak şekil seçeneklerini devre dışı bırakmak istiyorsunuz.
- Yalnız denetimleri kullanıyorsunuz: gerekmez. `shape` verin; denetim onu önemli olduğu yerde uygular, diğer yerlerde yok
  sayar.
- Boyut ya da varyant kararı: onlar her zaman geçerlidir; bu yardımcı yalnızca `shape` ile ilgilidir.

## Nasıl çalışır

İki girdili saf bir fonksiyondur; sinyal ya da DOM yoktur:

| Durum | Dönen şekiller |
|---|---|
| `variant` `"card"` | `["square", "rounded"]` (kart hiçbir zaman yuvarlak olmaz) |
| `kind` `"radio"` ve varyant `classic`, `soft` ya da verilmemiş | `[]` (radyonun kutusu hep yuvarlaktır; şekil bir şey değiştirmez) |
| geri kalan her şey (onay kutuları; `chip`, `toggle`, `segmented` ile radyolar) | `["square", "rounded", "circle"]` |

Şekiller: `square` keskin köşeler, `rounded` yumuşak yuvarlak köşeler (çoğu varyantın varsayılanı), `circle` tam yuvarlak
uçlar: `chip` için hap, `toggle` / `segmented` için yuvarlak düğmeler, onay kutusu için yuvarlak kutu. `chip`'in varsayılan
şekli `circle`'dır; diğer tüm varyantlar `rounded` ile başlar.

## Parametreler

- `variant` — `"classic" | "soft" | "chip" | "card" | "toggle" | "segmented"` ya da `undefined` (varsayılan görünüm,
  `"classic"`).
- `kind` — `"checkbox"` ya da `"radio"`.

## Dönüş değeri

`"square" | "rounded" | "circle"` dizisi; şeklin etkisi yoksa boş.

## Örnek

```tsx
import { shapesFor, Segmented, CheckboxGroup, type ChoiceVariant, type ChoiceShape } from "march/ui";

export function LookPicker() {
  let $variant: ChoiceVariant = "classic";
  let $shape: ChoiceShape = "rounded";
  const allowed = () => shapesFor($variant, "checkbox");

  return <div>
    <Segmented bind:value={$variant} options={["classic", "soft", "chip", "card", "toggle"]} />
    {/* only the shapes that change something are offered */}
    <Segmented bind:value={$shape} options={allowed().map((s) => ({ value: s, label: s }))} />
    <CheckboxGroup variant={$variant} shape={$shape} options={["Email", "SMS", "Push"]} />
  </div>;
}
```

## Sık yapılan hatalar

- Boş diziyi hata saymak: klasik ya da yumuşak görünümlü radyolar için doğru yanıt odur.
- Eski şekli tutmak: varyant değişince seçili şekil artık listede olmayabilir; ilk girdiye (ya da `"rounded"`'a) dönün.
- Varyantı bir kez okumak (`shapesFor($variant, …)` bir fonksiyonun dışında): sonuç güncellenmez; sinyali izlesin diye bir
  fonksiyon içinde çağırın.
