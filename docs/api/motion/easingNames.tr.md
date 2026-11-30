`easingNames()`, hareket motorunun o anda ada göre çözebildiği her easing'in adını döndürür. Kullanıcının bir easing
seçtiği arayüzler (ayar panelinde açılır liste, animasyon oyun alanı) ve bir temanın vaat ettiği eğrileri kaydettiğini
doğrulayan testler için vardır.

## Ne zaman kullanılır

- Bir `<select>` ya da seçiciyi mevcut easing'lerle doldurmak için.
- `easing` olarak vermek üzere olduğunuz adın var olduğunu, `ease()`'in sessizce fallback'e düşmesine izin vermeden
  denetlemek için.
- Bir hareket tasarlarken doğru eğriyi konsolda aramak için.

Adı eğriye çevirmek için `ease(ad)`, kendi adınızı eklemek için `defineEasing(ad, tanım)` kullanın.

## Nasıl çalışır

Liste, çağırdığınız anda motorun kayıt defterinden okunur. Yerleşiklerle başlar (`linear`, `in`, `out`, `in-out`,
`back`, `expo`, `ease`, `ease-in`, `ease-out`, `ease-in-out`, `easeOutQuart`, `spring`, `spring-soft`, `spring-snappy`,
`spring-wobbly`, `bounce`, `elastic`); ardından `defineEasing()` ile eklenenler kayıt sırasıyla gelir. Eski camelCase
takma adlar (`easeOutCubic`, …) `ease()` tarafından kabul edilir ama burada listelenmez; `"cubic-bezier(…)"` ya da
`"spring(300, 20)"` gibi CSS biçimli dizeler ad olmadığı için hiç listelenmez. Her çağrı yeni bir dizi döndürür; onu
değiştirmek kayıt defterini değiştirmez.

## Dönüş değeri

`string[]`: kayıtlı her easing adı.

## Örnek

```tsx
import { defineEasing, easingNames, ease } from "march/motion";

// An app-specific curve, available by name everywhere from now on
defineEasing("snap", "cubic-bezier(.2, 1.4, .4, 1)");

export function EasingPicker() {
  let $name = "out";
  return (
    <label>
      Easing
      <select value={$name} on:change={(e) => { $name = (e.target as HTMLSelectElement).value; }}>
        {/* Read when the component is created: includes "snap" because it was registered above */}
        <For each={easingNames()}>{(name) => <option value={name()}>{name()}</option>}</For>
      </select>
      <output>{ease($name).css ?? "JavaScript only"}</output>
    </label>
  );
}
```

## Sık yapılan hatalar

- Listede `"easeOutCubic"` ve diğer eski takma adların olmasını beklemek: `ease()` içinde çalışırlar ama kayıt
  defterinde ad değillerdir.
- Bir kez çağırıp sonucu önbelleğe almak: sonradan (bir tema ya da tembel modül tarafından) kaydedilen eğriler eksik
  kalır. Listeye ihtiyaç duyduğunuzda çağırın.
