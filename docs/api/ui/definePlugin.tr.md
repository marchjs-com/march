`definePlugin(plugin)`, **`AppUI` için bir eklentiyi** (March'ın IDE kabuğu) denetler, dondurur ve döndürür. Eklenti,
AppUI'ın kendisine dokunmadan dosya türleri, paneller, komutlar ve paylaşılan servisler eklemenin yoludur. Yerleşik
`codeEditorPlugin`, `typeScriptPlugin`, `debuggerPlugin`, `vaultPlugin` ve `aiPlugin` hep bununla yazılmıştır.

## Ne zaman kullanılır

- AppUI'a özel bir özellik eklemek istiyorsan: `.md` dosyaları için Markdown görüntüleyici, kısayollu bir "Çalıştır"
  komutu, bir Sorunlar paneli, başka bir eklentinin çağırabileceği bir servis.
- Bu özelliğin tek parça olarak kaldırılabilmesini istiyorsan: bir eklentinin eklediği her şey, eklenti kaldırılınca ya da
  AppUI gidince kaldırılır.
- Komut ya da dosya türü gerektirmeyen tek seferlik arayüz için `panels` içine bir panel vermek yeterlidir.

## Nasıl çalışır

Bir eklenti nesnesinin `id`'si, isteğe bağlı `title`, `version`, `requires` alanları ve `activate(ctx)` işlevi vardır.
`definePlugin`, `id`'nin harf, rakam, nokta ya da tireden oluştuğunu (harf ya da rakamla başlamalı) ve `activate`'in bir
fonksiyon olduğunu doğrular; aksi halde `Error` fırlatır. Dondurulmuş bir kopya döndürür.

`AppUI` eklentileri sırayla başlatır; her biri `requires` içinde adı geçenlerden sonra. Gereksinimleri etkin olmayan
eklenti bekler (konsola uyarı yazılır) ve gereksinimleri gelir gelmez başlar. Sonra `activate(ctx)` bir bağlamla çalışır:

- `ctx.fileType({ id, match, mount, title?, priority? })`: bir yolu neyin açtığı. `match` bir RegExp ya da fonksiyondur;
  iki tür uyarsa yüksek `priority` kazanır. `mount(file)` çizilecek düğümü döndürür; panel başına bir kez çağrılır.
- `ctx.panel(dockPanel)`: çalışma alanına eklenen panel.
- `ctx.command(spec)`: palet, kısayollar ve menüler için komut.
- `ctx.provide(name, service)` ve `ctx.service(name)`: bir nesneyi adla paylaşmak (ad başına tek sağlayıcı); diğer eklentiler
  gerektiğinde onu bulur.
- `ctx.on(event, fn)` ve `ctx.emit(event, data)`: eklentiler arası olaylar.
- `ctx.onDispose(fn)`: kaldırılırken `fn`'i çalıştırır.

Bir şey ekleyen her `ctx.` çağrısı, onu kaldıran bir fonksiyon döndürür; eklenti kaldırılınca hepsi kendiliğinden çalışır.
`activate` bir fonksiyon döndürürse o da kaldırmada çalışır. `activate` hata fırlatırsa o ana kadar eklenenler kaldırılır
ve eklenti başlamaz (hata konsola gider). Bir eklentiyi kaldırmak, önce onu `requires` eden eklentileri kaldırır.

## Parametreler

- `p` (`AppPlugin`): `{ id, title?, version?, requires?, activate(ctx) }`.

## Dönüş değeri

Aynı eklenti, dondurulmuş hâlde; `AppUI`'ın `plugins` listesine (ya da `kit.add(plugin)`'e) verilmeye hazır.

## Örnek

```tsx
import { AppUI, codeEditorPlugin, definePlugin } from "march/ui";
import { Markdown } from "march/ui";

// A plugin that previews Markdown files and adds a command.
const markdownPlugin = definePlugin({
  id: "my.markdown",
  requires: ["march.code"], // wait for the code editor plugin first
  activate(ctx) {
    ctx.fileType({
      id: "md", match: /\.md$/i, priority: 10,
      mount: (file) => <Markdown source={file.text()} />,
    });
    ctx.command({ id: "md.hint", title: "Markdown: show hint", run: () => ctx.emit("md:hint") });
    ctx.provide("markdown", { count: (text: string) => text.split(/\s+/).length });
    return () => console.log("markdown plugin removed");
  },
});

<AppUI panels={panels} plugins={[codeEditorPlugin(), markdownPlugin]} />
```

## Sık yapılan hatalar

- Boşluk ya da eğik çizgi içeren `id`: `definePlugin` hata fırlatır.
- Aynı servis adını iki eklentiden sağlamak: sonraki öncekinin yerini alır (konsola uyarı yazılır).
- `activate` içinde yavaş eşzamansız işi doğrudan yapıp hatasını ele almamak: `activate` beklenmez, reddedilen bir promise'i
  kit yakalamaz. Kendin ele al.
- Kendi dinleyicilerini `ctx` dışında (örneğin `window.addEventListener`) kaydedip kaldırmamak: `ctx.onDispose` kullan ya da
  bir temizlik fonksiyonu döndür.
