`ThemeToggle` en küçük görünüm denetimidir: her basışta **sistem → açık → koyu** arasında dönen tek bir simge düğmesi; geçerli
mod için monitör, güneş ya da ay gösterir. Seçim kaydedilir ve tüm sayfaya uygulanır. Üst çubuğa koyun; ziyaretçiler tek
tıkla açık ya da koyu seçebilir.

## Ne zaman kullanılır

- Üst çubukta ya da araç çubuğunda kompakt açık / koyu anahtarı: **ThemeToggle**.
- Mod ve renk temasını tek menüde: `ThemePicker`.
- Ayarlar sayfasında etiketli üç seçenekli seçim: `theme()` ve `setTheme()` ile bir `Segmented` ya da `RadioGroup` kurun.
- Tek bir modu gösteren önizleme (açık ve koyu örnekli tema düzenleyici): düğmeye kendi `value` ve `onChange`'inizi verin
  (aşağıya bakın).

## Nasıl çalışır

Varsayılan olarak düğme uygulamanın temasına bağlıdır. `theme()`'i okur; bu yüzden başka bir şey modu değiştirse bile
(`setTheme`, bir `ThemePicker`, başka bir düğme) simgesi modu izler; bir basış `theme.set(next)` çağırır; bu mod saklanır
(`localStorage` anahtarı `m.theme`), `<html data-theme>` güncellenir ve kurulu bir tema dalgasıyla canlandırılır. Döngü
sırası sabittir: sistem, açık, koyu, yeniden sistem.

`onChange` verilirse sayfa olmayan bir şey için **kontrollü** denetim olur: `value`'yu gösterir (yoksa `"system"`) ve
basılınca sıradaki modla `onChange(next)` çağırır, başka bir şey yapmaz. Sayfa temasına dokunulmaz; bu yüzden tek bir
önizlemeyi açık ile koyu arasında çevirmek için kullanabilirsiniz.

Bir `IconButton`'dır; yani ipucu gösteren, odaklanabilir sıradan bir düğmedir. Erişilebilir adı geçerli moddan kurulur: "Light
theme — change theme"; ipucu (`title`) "Light theme". Metinler `t` ile çevrilir.

## Prop'lar

- `value` — kontrol ettiğinizde gösterilecek mod: `"system" | "light" | "dark"` ya da sinyal / fonksiyon. Yalnız
  `onChange` ile birlikte kullanılır.
- `onChange` — her basışta sıradaki modla çağrılır. Verilirse düğme artık sayfanın temasını ne okur ne ayarlar.
- `class` — düğmeye eklenen sınıflar (her zaman `m-theme-toggle` vardır).

## Örnek

```tsx
import { ThemeToggle, ThemePreview, type ThemeMode } from "march/ui";

export function Header() {
  // bound to the page: no props needed
  return <header><h1>Console</h1><ThemeToggle /></header>;
}

export function PreviewCard() {
  // controlled: flips only this preview, the page keeps its mode
  let $mode: ThemeMode = "light";
  return <figure>
    <ThemePreview id="neon" mode={$mode === "system" ? null : $mode} />
    <ThemeToggle value={$mode} onChange={(m) => { $mode = m; }} />
  </figure>;
}
```

## Erişilebilirlik ve klavye

Gerçek bir `<button>`'dır: Tab ile ulaşılır, Enter ya da Space ile basılır. Adı geçerli modu ve eylemi söyler ("Dark theme —
change theme"); ekran okuyucu kullanıcısı neyin etkin olduğunu duyar. Simgeler süslemedir. Her basıştan sonra odak düğmede
kalır; art arda basışlar döngüyü sürdürür.

## Sık yapılan hatalar

- `onChange` olmadan `value` vermek: düğme `value`'yu yok sayar ve sayfanın modunu gösterir.
- Yalnız iki durum beklemek: döngü "system"i içerir; yalnız açık ile koyu arasında geçmek için `setTheme` ile kendi
  düğmenizi yazın.
- "system"in anlamsız olduğu yerde (bir cihazı izleyemeyen önizleme) kullanmak: örnekteki gibi "system"i kendiniz bir moda
  eşleyin.
