`semver()` `1.4.2` gibi anlamsal sürüm numarası için maskedir; isteğe bağlı ön sürüm (`-beta.1`) ve derleme (`+build.5`)
kısmı olabilir. Sürümde olamayacak karakterleri dışarıda tutar ve biçime uymayan metni bildirir.

## Ne zaman kullanılır

- Sürüm formu, paket düzenleyici, değişiklik günlüğü aracında sürüm alanı: **semver**.
- Ondalıklı düz sayı: `number()`. Tarihli sürüm: **dateField**.

## Nasıl çalışır

Harf, rakam, `.`, `+` ve `-` kabul eden, en çok 64 karakterlik bir metin maskesidir. Kullanıcı için hiçbir şey eklenmez;
noktaları kendisi yazar. Metin bitince `MAJOR.MINOR.PATCH` biçimine karşı sınanır; her biri rakam dizisidir; ardından
isteğe bağlı `-` ve noktayla ayrılmış harf, rakam, tire tanımlayıcıları, ardından isteğe bağlı `+` ve aynısı gelir.
`1.0.0`, `2.1.0-rc.1` ve `1.0.0+20260101` geçer; `1.0`, `v1.0.0` ve `1.0.0-` "Use a version like 1.2.3" iletisini
verir. Metin geçince alan tamamdır.

Denetim yalnızca biçimdir: sayıdaki baştaki sıfırı reddetmez (`01.2.3` geçer), sürümleri karşılaştırmaz. Sıralama için
bir paketin `semver`'ini kullan.

Ham değer yazıldığı gibi metindir. İpucu `1.0.0`'dır.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { semver } from "march/mask/presets";

export function Release() {
  let $version = "1.4.2";
  return (
    <Field label="Sürüm" hint="1.0.0-beta.1">
      <TextInput bind:value={$version} mask={semver()} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Baştaki `v`'yi yazmak: harf yazarken kabul edilir ama biçim denetimi sonra başarısız olur.
- Sürümleri sıralamak için kullanmak; maske yalnızca biçimi denetler.
