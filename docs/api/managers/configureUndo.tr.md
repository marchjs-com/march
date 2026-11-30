`configureUndo`, uygulamanın geri al / yinele geçmişinin boyutunu ve davranışını ayarlar. Geri alma yöneticisi
(`undoStack()`) tüm uygulama için tek bir geçmiş tutar: bir değişikliği `push()` (zaten yapılmış) ya da `run()` (şimdi
yap ve kaydet) ile kaydedersiniz; `undo()` / `redo()` geri ve ileri yürür. Komut kaydı üzerine kuruludur; bir komut adım
üretebilir, `edit.undo` / `edit.redo` komutları (`mod+z`, `mod+shift+z`) menülerde ve komut paletinde gösterilebilir.

## Ne zaman kullanılır

- Varsayılan 100 adım editörünüz için az ya da çoksa: `limit`.
- Yazmak her tuşta bir adım üretiyorsa ve gruplamayı değiştirmek istiyorsanız: `mergeMs`.
- `run()` fonksiyonu `{ undo }` dönen komutların otomatik kaydedilmesini istemiyorsanız: `commands: false`.
- Varsayılanlarla `push()`, `undo()` ya da `redo()` çağırmak için yapılandırma gerekmez.

## Nasıl çalışır

`configureUndo(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır (komut dinleyicisi kalkar); sonraki
`undoStack()` çağrısı yeni, boş bir geçmiş başlatır. Aynı `merge` anahtarıyla, birbirinden en çok `mergeMs` arayla
eklenen kayıtlar tek adım olur; "merhaba" yazmak beş değil bir geri almadır. `limit` aşılınca en eski adımlar düşer.
Geri aldıktan sonra yeni adım eklemek yinele listesini temizler. Kayıt, ilk `undoStack()` ya da `undoCommands()`
çağrısıyla başlar.

## Parametreler

- `config.limit` — tutulan adım sayısı; aşılınca en eskisi atılır. Varsayılan `100`.
- `config.mergeMs` — aynı `merge` anahtarlı kayıtlar bu kadar ms içinde tek adımdır. Varsayılan `1000`.
- `config.commands` — `true` (varsayılan): `run()` fonksiyonu `undo` (ve isteğe bağlı `redo`, `label`, `merge`) taşıyan bir
  nesne dönen komut bir adım olarak kaydedilir; etiket komutun başlığıdır.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureUndo, undoStack, undoCommands } from "march/managers";

configureUndo({ limit: 200, mergeMs: 800 });
undoCommands(); // registers edit.undo (mod+z) and edit.redo (mod+shift+z)

const rename = (row, next) => {
  const old = row.name();
  undoStack().run("Rename row", () => row.setName(next), () => row.setName(old));
};
```

## Sık yapılan hatalar

- Değişiklikler kaydedildikten sonra yapılandırmak: geçmiş atılır.
- `undo` işlevi etkiyi tam geri almayan bir kayıt eklemek: sonraki adımlar yanlış durum üzerinde çalışır.
