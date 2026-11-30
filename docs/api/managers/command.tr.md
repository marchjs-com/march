`command(spec)`, "Kaydet", "Ayarları aç" ya da "Projeyi sil" gibi bir kullanıcı eylemini **bir kez** tanımlar ve uygulamanın
komut kayıt defterine ekler. O eylemi gösteren ya da tetikleyen her şey aynı nesneyi kullanır: araç çubuğu düğmesi, menü
öğesi, komut paleti, klavye kısayolu. Hepsi tek başlığı, tek izin kuralını, tek "şimdi çalıştırabilir miyim?" kuralını,
tek "meşgul" durumunu ve tek kısayolu paylaşır; yani Kaydet menü öğesi devre dışıyken Kaydet düğmesi etkin kalamaz.

## Ne zaman kullanılır

- Birden fazla yerde görünen, kısayolu olan ya da komut paletinde aranabilir olması gereken eylemler.
- Tüm düğmelerinin uyması gereken bir izin kontrolü, uygunluk kuralı ya da meşgul durumu olan eylemler.
- İptal edilebilir olması ya da aynı anda iki kez çalışmaması gereken asenkron eylemler.
- Tek bir düğmedeki tek seferlik tıklama için değil: düz `on:click` daha basit. Onay, toast ve geri alma içeren eylem için
  `action()`'a bakın; komutlar birini sarabilir.

## Nasıl çalışır

`command(spec)` bir `Command` döndürür ve kayıt defterine ekler. `spec` alanları:

- `id` (zorunlu): `"doc.save"` gibi benzersiz kimlik. Aynı kimliği yeniden kaydetmek eskisini değiştirir (DEV'de uyarıyla).
- `title` (zorunlu): metin ya da dile uysun diye bir işlev (örnekteki gibi). `description`, `keywords` (ek arama
  sözcükleri), `group` (menü/palet bölümü), `icon`, `danger` arayüz tarafından gösterilir.
- `shortcut`: `"mod+s"` gibi bir kombinasyon (`mod`, Mac'te Cmd, diğerlerinde Ctrl). Burada yalnız **bildirilir** ve
  gösterilir; iki komut aynısını paylaşırsa DEV'de uyarı verilir ve `commands.conflicts()` listeler. Tuşları bağlamak
  `march/managers/command/ui` içindeki `bindCommandKeys()`'in işidir.
- `can`: izin kontrolü (bkz. `access`). Kullanıcının çalıştıramayacağı komut **her yerde gizlenir**.
- `when(...args)`: uygunluk, reaktif. `false` demek gösterilir ama **devre dışıdır**.
- `concurrency`: biri sürerken ikinci `run()` ne yapar: `"ignore"` (varsayılan), `"restart"` (ilkini iptal et, yeniden
  başlat) ya da `"parallel"`.
- `palette`: `false` onu komut paletinden çıkarır (varsayılan listelenir).
- `run(ctx, ...args)`: işi yapar, eşzamanlı ya da asenkron. `ctx`; `id`, `args` ve bir `signal` (`AbortSignal`; `fetch`'e
  verin) içerir.

Dönen `Command`: `title()`, `busy()` (şimdi çalışıyor, reaktif), `visible()` (`can` geçiyor), `enabled(...args)` (görünür,
`when` geçiyor, `parallel` değilse meşgul değil), `run(...args)`, `cancel()`, `dispose()`.

`run`, sonuçla çözülür; atlandıysa (izin yok, uygun değil, meşgulken yok sayıldı) ya da iptal edildiyse `undefined` ile.
`run` içindeki hata, promise'i reddeder. Bir bileşenin içinde yaratılan komut, sahibi kapanınca kaldırılır.

İşaretlemede `command:id` yönergesi: `<button command:doc.save>`: tıklama çalıştırır, `disabled` `enabled()`'ı, `aria-busy`
`busy()`'yi, `hidden` `visible()`'ı izler ve `aria-keyshortcuts` ayarlanır.

## Örnek

```tsx
import { command, commands } from "march/managers";
import { t } from "march";

let $dirty = false;

const save = command({
  id: "doc.save",
  title: () => t`Kaydet`,
  group: "Dosya",
  shortcut: "mod+s",
  can: "docs.edit",                         // hidden for people without this permission
  when: () => $dirty,                       // disabled while there is nothing to save
  concurrency: "ignore",                    // a second Ctrl+S while saving does nothing
  run: async ({ signal }) => {
    const res = await fetch("/api/doc", { method: "POST", body: "{}", signal });
    $dirty = false;
    return res.ok;
  },
});

export const Toolbar = () => (
  <div>
    <button command:doc.save>Kaydet</button>
    <span>{() => (save.busy() ? "Kaydediliyor…" : "")}</span>
  </div>
);

await commands.run("doc.save");              // the same action, from code
```

## Sık yapılan hatalar

- Çok kez çizilen bir bileşen içinde kararsız kimlikle komut kaydetmek: her çizim öncekini değiştirir. Komutları modül
  düzeyinde ya da uygulamada bir kez tanımlayın.
- `command:doc.save`'i komut kaydedilmeden kullanmak: hata fırlatır ("no such command"). Önce kaydedin.
- `shortcut`'ın tuşu kendiliğinden bağlamasını beklemek. Burada yalnız meta veridir; `bindCommandKeys()` çağırın.
- `signal`'i yok saymak: `cancel()` ve `"restart"` isteğinizi durduramaz.
