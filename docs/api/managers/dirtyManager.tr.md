`dirtyManager`, `dirtyState()`'in arkasındaki tutamaktır: `defineManager`'ın "kaydedilmemiş değişiklikler" servisi için
ürettiği yönetici nesnesi. Kaydedilmemiş işi izlemek ve sormak için `dirtyState()` çağırırsın; servisi yönetmek
(uyarılarını açılışta ayarlamak, çalışıp çalışmadığına bakmak, kapatmak) için `dirtyManager` kullanırsın.

## Ne zaman kullanılır

- Ayrılma uyarılarını tüm uygulama için açıp kapatmak: `dirtyManager.configure({ warnOnUnload: false })`
  (`configureDirty` ile aynı).
- "Kaydetmeden çıkılsın mı?" diyaloğunu kendi diyaloğunla değiştirmek:
  `dirtyManager.configure({ confirm: (items) => … })`.
- Servisi başlatmadan var olup olmadığını sormak: `dirtyManager.alive()`.
- Form ve taslakları izlemek için: **dirtyState()**, yani `dirtyManager.get()`.

## Nasıl çalışır

`"dirty"` adlı bir `Manager<DirtyState, DirtyConfig>`.

- `config()` `{ warnOnUnload, guardRoutes, confirm }` döndürür (varsayılanlar `true`, `true`, `null`).
- `get()` servisi ilk çağrıda kurar. Kurulurken tarayıcının `beforeunload` dinleyicisi (`warnOnUnload` ise) ve router'ın
  `beforeLeave` koruması (`guardRoutes` ise) kaydedilir.
- `configure(kısmi)` canlı örneği dispose eder; bu yüzden **şimdiye kadar izlenen ya da işaretlenen her şey unutulur**:
  kayıtlar örneğin içindedir. Hiçbir bileşen `dirtyState().track(...)` çağırmadan önce, bir kez yapılandır.
- `dispose()` iki korumayı kaldırır ve değişiklik raporlamasını durdurur. Kayıtlar örnekle birlikte atılır.

## Örnek

```ts
import { dirtyManager, dirtyState } from "march/managers";
import { openSaveDialog } from "./dialogs";

// startup: use our own dialog, which lists what is unsaved and offers "Save and leave"
dirtyManager.configure({
  confirm: async (items) => {
    const choice = await openSaveDialog(items.map((i) => i.label));
    if (choice === "save") await dirtyState().saveAll();
    return choice !== "stay";
  },
});

// later, anywhere
dirtyState().mark("draft", "Draft note");
console.log(dirtyManager.alive()); // true
```

## Sık yapılan hatalar

- Formlar izlemeye başladıktan sonra `configure` çağırmak: kayıtları kaybolur ve ayrılma koruması onları kapsamaz.
- `warnOnUnload`'u kapatıp router geçişlerinin sormayı bırakmasını beklemek: o ayar `guardRoutes`'tur.
- Bileşenin temizliğinde dispose etmek: yönetici uygulama geneldir, başka ekranlar ona bağlıdır.
