`commandManager`, komut kayıt defterinin yaşam döngüsü tutamacıdır. Kayıt defteri, ilk kullanımda tembel oluşturulan tek
bir ortak örnektir; `commandManager` onu tutar. Uygulama kodu komut tanımlamak için `command()`, bulup çalıştırmak için
`commands`, tek genel seçenek için `configureCommands()` kullanır.

## Ne zaman kullanılır

- Tanımlamak: `command`. Bulmak, listelemek, çalıştırmak: `commands`. Geçmiş kancası: `onCommandRun`. Seçenekler:
  `configureCommands`.
- Kayıt defterinin var olup olmadığına bakmak, seçeneğini okumak ya da testte her şeyi sıfırlamak: `commandManager`.

## Üyeler

- `name`: `"command"` (olaylar `command:start`, `command:register`, `command:run`, `command:done`, `command:cancel`,
  `command:error`, `command:dispose`).
- `get()`: kayıt defteri (`register`, `get`, `list`, `run`, `conflicts`, `onRun`), gerekirse şimdi oluşturulur.
- `alive()`: var mı.
- `config()`: `{ palette: true }`: komutların `<CommandPalette>`'te listelenip listelenmediği.
- `configure(partial)`: seçenekleri birleştirir. Canlı kayıt defteri kapatılır: **kayıtlı tüm komutlar düşer**.
- `dispose()`: çalışan komutları iptal eder, paletten çıkarır, kayıt defterini ve geçmiş kancalarını boşaltır.

## Örnek

```ts
import { command, commands, commandManager, configureCommands } from "march/managers";

configureCommands({ palette: false });           // no command appears in the palette

command({ id: "app.ping", title: "Ping", run: () => "pong" });
console.log(commands.list().length);             // 1
console.log(commandManager.config().palette);    // false

// In a test: forget every command
commandManager.dispose();
console.log(commands.list().length);             // 0
```

## Sık yapılan hatalar

- Komutlar kaydedildikten sonra `configureCommands` ya da `dispose` çağırmak: hepsi kaldırılır ve `command:id` ile kurulan
  düğmeler artık var olmayan komutları gösterir. Önce yapılandırın, sonra kaydedin.
- Olayları `commandManager` üzerinde beklemek: `onManager("command:*", fn)` ile dinleyin.
