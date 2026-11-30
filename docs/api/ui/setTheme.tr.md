`setTheme(mode)`, tüm uygulama için açık, koyu ve "cihazımı izle" arasında seçim yapar ve seçimi hatırlar. `theme.set` ile
aynı fonksiyondur (yalnız ayarlayan kod için daha kısa ad); `ThemeToggle` ve `ThemePicker` kullanıcı bastığında bunu çağırır.

## Ne zaman kullanılır

- Kendi denetiminiz (ayarlarda radyo, klavye kısayolu, "koyu mod" anahtarı) modu ayarlıyor: **setTheme**.
- Geçerli seçimi reaktif okumak: `theme()`; "system" çözüldükten sonraki gerçek açık / koyu: `resolvedTheme()`.
- Modları dönüşümlü değiştiren hazır düğme: `<ThemeToggle />`; renk temalarını da içeren menü: `<ThemePicker />`.
- Başka renk paleti (Cream, Neon, …): o `setColorTheme`'dir; iki modda da çalışır.

## Nasıl çalışır

Mod üç metinden biridir: `"system"` (işletim sistemini izle), `"light"` ya da `"dark"`. `march/ui` ilk yüklendiğinde kayıtlı
seçimi `localStorage`'da `m.theme` altında (düz metin) okur ve uygular; geri dönen ziyaretçi seçimini hemen görür; kayıt
yoksa mod `"system"`'dir.

`setTheme(v)` çağrısı:

1. başka bir değerde `March: theme must be one of system, light, dark.` hatası fırlatır (sessizce varsayılana düşmeyen
   tek ayarlayıcı budur);
2. değer gerçekten değişiyorsa `restyleAhead()` çağırır; kurulu bir tema dalgası hazırlanabilsin;
3. reaktif `theme` sinyalini ayarlar, metni `localStorage`'a yazar ve özniteliği uygular: `<html>`'e `data-theme="dark"` /
   `"light"`, `"system"` için kaldırır; kararı CSS'in `prefers-color-scheme` kuralları verir;
4. değişikliği geçişler kapalı tek bir stil geçişinde uygular (bkz. `restyleInstantly`); büyük sayfa takılmaz.

Bileşenler modu kodda denetlemez: renkleri, özniteliğin değiştirdiği CSS değişkenleridir.

## Parametreler

- `mode` — `"system"`, `"light"` ya da `"dark"`.

## Dönüş değeri

Ayarlanan mod.

## Örnek

```tsx
import { setTheme, theme, key } from "march/ui";

// a settings control and a shortcut that both set the mode
export function AppearanceSetting() {
  key("mod+shift+l", () => setTheme(theme() === "dark" ? "light" : "dark"), { description: "Toggle dark mode" });

  return <div role="radiogroup" aria-label="Appearance">
    <For each={() => ["system", "light", "dark"] as const}>
      {(m) => <Button
        variant="secondary"
        pressed={() => theme() === m()}
        on:click={() => setTheme(m())}>
        {m()}
      </Button>}
    </For>
  </div>;
}
```

## Sık yapılan hatalar

- Mantıksal değer (`setTheme(true)`) ya da farklı yazım (`"Dark"`) vermek: hata fırlatır.
- `<html>` üzerine `data-theme`'i kendiniz yazmak: sinyali, depolamayı ve geçişi atlar.
- Sunucuda modül düzeyinde çağırmak: `document` ve depolama yokken sinyal yine güncellenir ama hiçbir şey uygulanmaz ya da
  kaydedilmez.
- `setTheme("system")`'in uygulamayı işletim sistemine yalnız bir kez uydurmasını beklemek: onu izler; öznitelik kalkar ve
  kararı CSS verir.
