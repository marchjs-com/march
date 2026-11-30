`disposeCommands()` komut yöneticisini kapatır. Komut yöneticisi, kullanıcının yapabildiği her şeyin (Kaydet, Dışa aktar,
Ayarları aç) menülerin, araç çubuklarının, düğmelerin ve komut paletinin paylaştığı kayıt defteridir. `disposeCommands()`
çalışan komutları iptal eder, **kayıtlı her komutu kaldırır** ve örneği unutur. Bir şey döndürmez.

## Ne zaman kullanılır

- Test temizliği: bir testte kaydedilen komutlar diğeriyle çakışmasın (aynı id eskinin yerine geçtiği için hatalar
  gizlenir).
- Tüm komut kümesini değiştirmek, örneğin çıkışta; ardından yeni kullanıcının komutlarını kaydetmek.
- `palette` seçeneğini değiştirmek: **configureCommands** senin yerine dispose eder.

## Nasıl çalışır

Canlı örnek varsa çalışan her komutun `signal`'ini abort eder, komutları komut paletinde listelemeyi bırakır, komut listesini
boşaltır ve `onCommandRun` geçmiş kancalarını temizler. Sonrasında `commands.get("doc.save")` `undefined` olur ve
`commands.run("doc.save")` "no command" hatasıyla reddedilir. Bileşen içinde `command(...)` ile kaydedilenler zaten
bileşenle birlikte kalkar; modül düzeyinde kaydettiklerin sonraki örnek tarafından yeniden kaydedilmez: `command(...)`'ı
yeniden çağırana kadar yoktur. Dispose edilmiş komuta bağlı bir düğme eski nesnesini tutmaya devam eder.

## Örnek

```ts
import { command, commands, disposeCommands } from "march/managers";

command({ id: "doc.save", title: "Save", shortcut: "mod+s", run: async ({ signal }) => api.save({ signal }) });
console.log(commands.list().length);   // 1

disposeCommands();                     // running saves are aborted, the list is empty
console.log(commands.get("doc.save")); // undefined

// register again for the next user
command({ id: "doc.save", title: "Save", run: async () => api.save() });
```

## Sık yapılan hatalar

- `configureCommands`'ı açılışta geç çağırmak: zaten kayıtlı komutları sessizce düşürür. Önce yapılandır.
- Modül düzeyindeki komutların geri geleceğini sanmak: yeniden kaydet, örneğin girişten sonra çağırdığın bir fonksiyondan.
